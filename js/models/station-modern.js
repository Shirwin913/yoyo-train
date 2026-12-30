/* 歐式石造加現代鋼構玻璃的站房：石拱門裡是貫穿前後的玻璃大廳，兩旁是石砌樓房與鐘塔，再接玻璃候車廳與端亭 */
'use strict';

/* 屋裡和雨棚下的東西：材質和建築一樣，入夜後被燈光照亮，隔著玻璃看就像一盞燈籠 */
const HALL_LIT = { value: 0 }, AWNING_LIT = { value: 0 };
const litSkin = glow => {
  const m = keep(TM({ vertexColors: true }));
  m.onBeforeCompile = sh => {
    vcMat.onBeforeCompile(sh); sh.uniforms.hallLit = glow;
    sh.fragmentShader = 'uniform float hallLit;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.80, 0.56) * hallLit * (0.8 + 0.4 * vTpN.y);');
  };
  m.customProgramCacheKey = () => 'skinlit'; return m;
};
const hallMat = litSkin(HALL_LIT), awningMat = litSkin(AWNING_LIT);
/* 清玻璃：正面看很透明，斜著看映出天空；反光的地方不透明 */
const hallGlass = (() => {
  const m = keep(TM({ color: 0x6f8c90, transparent: true, opacity: 0.17, depthWrite: false, roughness: 0.05, envMapIntensity: 1.5, side: THREE.DoubleSide }));
  m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );', 'vec3 shine = reflectedLight.directSpecular + reflectedLight.indirectSpecular; float solid = mix(diffuseColor.a, 1.0, clamp(max(shine.r, max(shine.g, shine.b)), 0.0, 1.0)); gl_FragColor = vec4((shine + (outgoingLight - shine) * diffuseColor.a) / max(solid, 0.01), solid);'); };
  m.customProgramCacheKey = () => 'hallglass'; return mirrors(m, 1);
})();

/* 烤漆鋼材：乾淨，不生鏽 */
const CLEAN = SK.leaf;
const arcPts = (R, a0, a1, n, x, y) => range(0, n, 1).map(i => { const a = lerp(a0, a1, i / n); return [(x || 0) + Math.sin(a) * R, (y || 0) + Math.cos(a) * R]; });
/* 弧形的框條，中心在原點，角度從正上方算起 */
const arcBand = (R0, R1, a0, a1, t, n) => plate([...arcPts(R1, a0, a1, n), ...arcPts(R0, a1, a0, n)], [], t);

/* 一座車站的零件，依材質分開收：S 石材與屋頂、M 大廳裡被燈光照亮的構件、A 雨棚的構件、N 室內擺設、G 玻璃、W 看得到室內的窗、L 燈、C 鐘面、T 站名、D 時刻表 */
function stationKit() {
  const lists = { S: [], M: [], A: [], N: [], G: [], W: [], L: [], C: [], T: [], D: [] };
  /* 車站的窗裡是大廳和辦公室，不掛窗簾 */
  const office = W => (g, ...a) => { const r = glazed(W)(g, ...a), s = r.attributes.surf; for (let i = 0; i < s.count; i++) s.setW(i, s.getW(i) + 14400); return r; };
  const at = (f, y) => { const K = {}; for (const n in lists) K[n] = grp(lists[n], f.x, y, f.z, f.hd); K.W = office(K.W); return K; };
  return { lists, at };
}
/* 整組零件一起轉向：用「正面朝 +z」的方式描述每一面牆 */
const turnKit = (K, X, Y, Z, ry) => { const k = {}; for (const n in K) k[n] = turned(K[n], X, Y, Z, ry); return k; };
/* 有貼圖的平面（鐘面、站名、時刻表）合成一個模型；c 是貼圖的範圍 [左, 下, 右, 上] */
function flatMesh(list, mat) {
  if (!list.length) return null;
  const P = [], N = [], U = [];
  for (const [g, c] of list) { const n = g.index ? g.toNonIndexed() : g, u = n.attributes.uv, r = c || [0, 0, 1, 1]; P.push(...n.attributes.position.array); N.push(...n.attributes.normal.array); for (let i = 0; i < u.count; i++) U.push(lerp(r[0], r[2], u.getX(i)), lerp(r[1], r[3], u.getY(i))); }
  const g = rawGeo(P, N); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; world.add(m); return m;
}

/* ---------- 石砌樓房 ---------- */
/* 一樓的大石塊：一排排橫向凹縫，遇到門窗就斷開 */
function rustic(S, w, y0, y1, holes, col, r) {
  const n = Math.round((y1 - y0) / 0.47), h = (y1 - y0) / n;
  for (let i = 0; i < n; i++) {
    const a = y0 + i * h, b = a + h; let free = [[-w / 2, w / 2]];
    for (const o of holes) {
      if (o.y > b - 0.02 || o.y + o.h + (o.rise ? 0.24 : 0) < a + 0.02) continue; let hw = o.w / 2;
      if (o.rise) { const R = (o.rise * o.rise + hw * hw) / (2 * o.rise) + 0.24, d = a - (o.y + o.h + 0.24 - R); if (d > 0) hw = Math.sqrt(Math.max(0, R * R - d * d)); }
      free = free.flatMap(([p, q]) => o.x + hw <= p || o.x - hw >= q ? [[p, q]] : [[p, o.x - hw], [o.x + hw, q]]).filter(([p, q]) => q - p > 0.07);
    }
    for (const [p, q] of free) S(as(SK.plaster, RB(q - p, h - 0.045, 0.1, 0.022)), new THREE.Color(col).multiplyScalar(0.93 + r() * 0.13), (p + q) / 2, (a + b) / 2, 0);
  }
}
/* 一面牆：一樓是凹縫石塊配拱窗，二樓是長窗，中間有腰線，頂上有齒飾和飛簷。原點在牆腳中點，y=0 是地板。
   o = {low: 一樓窗的位置, high: 二樓窗的位置, lw, lh, hw, hh, door, top} */
function stoneFace(K, w, o, look, r) {
  const { wall, skin, dress, frame } = look, mid = 4.5, top = o.top, low = o.low.map(x => ({ x, y: 0.75, w: o.lw, h: o.lh, rise: o.lw / 2, cols: 2, rows: 2 })), high = o.high.map(x => ({ x, y: mid + 0.72, w: o.hw, h: o.hh, rise: 0, cols: 2, rows: 2 }));
  const D = o.door === undefined ? null : { x: o.door, y: 0.02, w: 1.9, h: 3.5, rise: 0.95 }, holes = [...low, ...high, ...(D ? [D] : [])];
  wallWith(K.S, null, w, -0.2, top, holes, wall, skin); for (const h of [...low, ...high]) sash(K.S, K.W, h, frame, dress, true);
  rustic(K.S, w, 0.1, mid - 0.1, D ? [...low, D] : low, look.rustic, r); if (D) steelDoor(K, D, look);
  const S = (g, c, ...a) => K.S(as(SK.plaster, g), c, ...a);
  for (const [h, d, y] of [[0.24, 0.24, mid + 0.02], [0.1, 0.34, mid + 0.18], [0.3, 0.2, top - 0.42], [0.14, 0.62, top - 0.05], [0.12, 0.5, top + 0.07]]) S(RB(w + (o.wrap === undefined ? 0.24 : o.wrap), h, d, 0.03), dress, 0, y, d / 2 - 0.08);
  const n = Math.round(w / 0.36); for (let i = 0; i < n; i++) S(Bx(0.17, 0.17, 0.2), dress, (i + 0.5 - n / 2) * w / n, top - 0.2, 0.17);
  for (const h of high) { S(RB(o.hw + 0.7, 0.1, 0.3, 0.02), dress, h.x, h.y + o.hh + 0.4, 0.1); for (const s of [-1, 1]) S(RB(0.16, o.hh, 0.1, 0.02), dress, h.x + s * (o.hw / 2 + 0.08), h.y + o.hh / 2, 0.02); } /* 窗的石框與窗楣 */
}
/* 鋼框玻璃門，配石拱 */
function steelDoor(K, o, look) {
  const { x, y, w, h, rise } = o, M = (g, ...a) => K.S(as(CLEAN, g), look.frame, ...a), head = h - rise - 0.06;
  M(plate(openingPts(w, h, rise), [openingPts(w, h, rise, 0.08)], 0.12), x, y, -0.16); M(Bx(w - 0.1, 0.12, 0.14), x, y + head, -0.15); M(Bx(0.09, head, 0.07), x, y + head / 2, -0.17);
  for (const s of [-1, 1]) { M(Bx(w / 2 - 0.1, 0.2, 0.06), x + s * w / 4, y + 0.1, -0.17); M(limb([x + s * 0.12, y + 0.85, -0.08], [x + s * 0.12, y + 1.75, -0.08], 0.018, 0.018, 8), 0, 0, 0); }
  K.W(pane(openingPts(w, h, rise, 0.07)), 0, x, y, -0.19); archStones(K.S, x, y, w, h, rise, look.dress);
  K.S(as(SK.flag, RB(w + 0.5, 0.1, 0.7, 0.02)), look.dress, x, y - 0.03, 0.12);
}
/* 轉角的隅石 */
function cornerStones(K, hx, hz, y0, y1, col, r, ends) {
  for (const cx of [-1, 1]) for (const cz of ends || [-1, 1]) for (let j = 0; y0 + j * 0.36 + 0.3 < y1; j++) { const a = j % 2 ? 0.62 : 0.4, b = j % 2 ? 0.4 : 0.62; K.S(as(SK.plaster, RB(a, 0.335, b, 0.025)), new THREE.Color(col).multiplyScalar(0.92 + r() * 0.13), cx * (hx + 0.06 - a / 2), y0 + j * 0.36 + 0.18, cz * (hz + 0.06 - b / 2)); }
}
/* 山牆：順著屋頂斜邊的石簷，中間一個圓窗，尖端和兩角立著石球。K 已轉到山牆那一面 */
function pediment(K, hw, H, eave, look) {
  const S = (g, ...a) => K.S(as(SK.plaster, g), look.dress, ...a), a = Math.atan2(H, hw), y = eave + H * 0.36, R = Math.min(0.62, H * 0.19), ball = k => lathe([[0.2, 0], [0.2, 0.12], [0.09, 0.17], [0.09, 0.24], [0.19, 0.33], [0.22, 0.45], [0.17, 0.57], [0.05, 0.64], [0, 0.65]].map(p => [p[0] * k, p[1] * k]), 20);
  for (const s of [-1, 1]) { S(RB(Math.hypot(hw, H) + 0.12, 0.22, 0.5, 0.03), s * hw / 2, eave + H / 2 + 0.06, 0.16, 0, 0, -s * a); S(RB(Math.hypot(hw, H), 0.12, 0.62, 0.03), s * hw / 2, eave + H / 2 + 0.2, 0.18, 0, 0, -s * a); S(RB(0.5, 0.3, 0.6, 0.03), s * (hw - 0.1), eave + 0.12, 0.18); S(ball(1), s * (hw - 0.12), eave + 0.27, 0.2); }
  S(RB(0.56, 0.4, 0.62, 0.03), 0, eave + H + 0.12, 0.18); S(ball(1.25), 0, eave + H + 0.32, 0.18);
  S(latheZ([[R, -0.1], [R + 0.24, -0.1], [R + 0.27, 0], [R + 0.2, 0.08], [R + 0.02, 0.05]], 32), 0, y, 0.06); K.W(new THREE.CircleGeometry(R + 0.03, 28), 0, 0, y, 0.03);
  for (const q of [0, Math.PI / 2]) K.S(as(CLEAN, Bx(0.05, R * 2, 0.05)), look.frame, 0, y, 0.05, 0, 0, q);
}
/* 牆腳往下的石基，斜坡上的那一側才不會懸空 */
const footing = (K, hx, hz, look) => { K.S(as(SK.stone, Bx(hx * 2 + 0.24, 5.4, hz * 2 + 0.24)), look.base, 0, -2.86, 0); K.S(as(SK.plaster, RB(hx * 2 + 0.4, 0.16, hz * 2 + 0.4, 0.04)), look.dress, 0, -0.12, 0); };

/* ---------- 玻璃大廳 ---------- */
/* 大廳各部位的尺寸（公尺）：石拱的內半徑與外半徑、起拱點的高度 */
const NAVE = { r: 3.55, out: 4.75, spring: 7.2, hx: 4.4 };
/* 石拱門：兩側石柱、一圈楔形石、鋼框玻璃，正中間掛大鐘。K 的 z=0 是牆面；front 是月台那一面 */
function archPortal(K, look, front, r) {
  const { r: a, out, spring } = NAVE, S = (g, c, ...p) => K.S(as(SK.plaster, g), c, ...p), M = (g, ...p) => K.M(as(CLEAN, g), look.frame, ...p), half = Math.PI / 2;
  S(plate([[-out, -0.2], [-out, spring], ...arcPts(out, -half, half, 36, 0, spring), [out, -0.2], [a, -0.2], ...arcPts(a, half, -half, 36, 0, spring), [-a, -0.2]], [], 0.9), look.rustic, 0, 0, 0.1);
  for (const s of [-1, 1]) {
    for (let j = 0; j < 14; j++) S(RB(out - a + 0.1, 0.445, 0.98, 0.025), new THREE.Color(look.rustic).multiplyScalar(0.93 + r() * 0.13), s * (a + out) / 2, 0.34 + j * 0.485, 0.1);
    S(RB(out - a + 0.34, 0.2, 1.24, 0.03), look.dress, s * (a + out) / 2, spring - 0.08, 0.1); S(RB(out - a + 0.2, 0.14, 1.1, 0.03), look.dress, s * (a + out) / 2, spring - 0.25, 0.1); S(RB(out - a + 0.3, 0.34, 1.2, 0.03), look.dress, s * (a + out) / 2, 0.02, 0.1);
  }
  const n = 25; for (let i = 0; i < n; i++) { const key = i === 12, u = 0.004, a0 = -half + Math.PI * i / n + u, a1 = -half + Math.PI * (i + 1) / n - u; S(arcBand(a - 0.03, key ? out + 0.22 : out - 0.16, a0, a1, key ? 1.3 : 1.02, 2), new THREE.Color(look.dress).multiplyScalar(0.9 + r() * 0.13), 0, spring, 0.1); }
  S(arcBand(out - 0.13, out + 0.12, -half, half, 1.16, 40), look.dress, 0, spring, 0.1); S(arcBand(out + 0.12, out + 0.2, -half, half, 1.34, 40), look.dress, 0, spring, 0.1);
  /* 玻璃與細鋼框 */
  K.G(pane([[-a, 0], [a, 0], ...arcPts(a, half, -half, 36, 0, spring)]), 0, 0, 0, 0.02);
  M(plate([[-a, 0], [-a, spring], ...arcPts(a, -half, half, 36, 0, spring), [a, 0], [a - 0.12, 0.0], ...arcPts(a - 0.12, half, -half, 36, 0, spring), [-a + 0.12, 0]], [], 0.22), 0, 0, 0.02);
  for (const x of [-2.4, -1.2, 1.2, 2.4]) M(Bx(0.07, spring, 0.2), x, spring / 2, 0.02); M(Bx(0.07, spring - 4.25, 0.2), 0, (spring + 1.85) / 2, 0.02);
  for (const [y, h, d] of [[0.07, 0.14, 0.2], [3.05, 0.2, 0.34], [4.55, 0.07, 0.18]]) M(Bx(a * 2 - 0.1, h, d), 0, y, 0.02); for (const s of [-1, 1]) for (const [y, h, d, x] of [[5.9, 0.07, 0.18, 0], [spring, 0.16, 0.3, 1.2]]) M(Bx(a - x, h, d), s * (a + x) / 2, y, 0.02);
  for (let i = 1; i < 8; i++) { const t = -half + Math.PI * i / 8, p = q => [Math.sin(t) * q, spring + Math.cos(t) * q, 0.02]; M(limb(p(1.2), p(a - 0.06), 0.035, 0.035, 6), 0, 0, 0); } M(arcBand(2.3, 2.37, -half, half, 0.16, 30), 0, spring, 0.02);
  /* 大鐘：兩面都看得到 */
  for (const s of [1, -1]) { M(latheZ([[1.06, -0.02], [1.24, -0.02], [1.27, 0.05], [1.2, 0.13], [1.08, 0.13], [1.06, 0.06]], 48).scale(1, 1, s), 0, spring, 0.02); K.C(new THREE.CircleGeometry(1.09, 48).rotateY(s > 0 ? 0 : Math.PI), 0, 0, spring, 0.02 + s * 0.1); }
  /* 兩扇自動門與站名 */
  for (const s of [-1, 1]) { M(Bx(0.07, 2.95, 0.07), s * 0.05, 1.47, 0.12); M(Bx(1.1, 0.12, 0.07), s * 0.62, 0.1, 0.12); K.M(as(CLEAN, limb([s * 0.17, 0.8, 0.2], [s * 0.17, 1.8, 0.2], 0.02, 0.02, 10)), 0xc9cdcf, 0, 0, 0); }
  K.S(as(CLEAN, RB(5.3, 0.86, 0.16, 0.03)), look.frame, 0, 3.72, 0.34); K.T(new THREE.PlaneGeometry(5.2, 0.78), NAME_UV.gate, 0, 3.72, 0.426);
  if (front) S(RB(a * 2 + 0.1, 0.5, 0.9, 0.02), look.dress, 0, -0.23, 0.3); else marquise(K, look, 3.28, 7.4, 2.3);
}
/* 街道那一面的鋼與玻璃雨庇，用斜拉桿吊著 */
function marquise(K, look, y, w, d) {
  const M = (g, ...p) => K.M(as(CLEAN, g), look.steel, ...p);
  for (const x of [-0.5, -0.167, 0.167, 0.5].map(k => k * (w - 0.5))) { M(sidePlate([[0, 0], [d, 0.12], [d, 0.2], [0, 0.34]], [], 0.07), x, y - 0.2, 0.6); if (Math.abs(x) > 2) M(limb([x, y + 1.9, 0.6], [x, y + 0.02, 0.6 + d * 0.8], 0.022, 0.022, 6), 0, 0, 0); }
  K.G(as(SK.glass, Bx(w, 0.025, d)), 0, 0, y + 0.1, 0.6 + d / 2, -0.04); for (const z of [0.06, 0.5, 0.97]) M(Bx(w, 0.09, 0.07), 0, y + 0.05 + z * 0.06, 0.6 + d * z);
  K.L(Bx(w - 0.7, 0.035, 0.05), 0, 0, y - 0.02, 0.72);
}
/* 盆栽小樹：方形石盆裡一棵修剪過的樹 */
function pottedTree(F, x, z, h, r) {
  F(as(SK.plaster, RB(1.0, 0.55, 1.0, 0.04)), 0xdad5ca, x, 0.29, z); F(as(SK.gravel, Bx(0.84, 0.04, 0.84)), 0x3a2c20, x, 0.55, z); F(as(SK.wood, limb([x, 0.5, z], [x + 0.05, h, z], 0.05, 0.03, 8)), 0x5f4a36, 0, 0, 0);
  blooms(F, x, 0.62, z, 0.8, 0.8, r, [0xf2ede0, 0xd9a63a], 120); for (let i = 0; i < 6; i++) blooms(F, x + (r() - 0.5) * 0.5, h - 0.35 + i * 0.2, z + (r() - 0.5) * 0.5, 1.2 - i * 0.13, 1.2 - i * 0.13, r, [0x6f9a48, 0x5a8440], 150);
}
/* 現代長椅：木條椅面，兩端是鋼板腳。椅面沿著 z，正面朝 +x；和原本的長椅一樣長 */
function benchModern(F, steel) {
  for (let i = 0; i < 5; i++) F(as(SK.wood, RB(0.088, 0.035, 1.9, 0.01)), 0xa87848, -0.2 + i * 0.1, 0.45 - (i === 4 ? 0.01 : 0), 0); for (let i = 0; i < 3; i++) F(as(SK.wood, RB(0.03, 0.09, 1.9, 0.01)), 0xa87848, -0.27 - i * 0.03, 0.6 + i * 0.12, 0, 0, 0, 0.22);
  for (const z of [-0.72, 0.72]) { F(as(CLEAN, plate([[-0.3, 0], [0.24, 0], [0.24, 0.04], [0.02, 0.07], [0.02, 0.38], [0.25, 0.4], [0.25, 0.43], [-0.24, 0.43], [-0.35, 0.92], [-0.39, 0.92], [-0.28, 0.4], [-0.06, 0.38], [-0.06, 0.07], [-0.3, 0.04]], [], 0.05)), steel, 0, 0, z); F(as(CLEAN, tube([[-0.31, 0.7, z], [0.0, 0.68, z], [0.2, 0.67, z], [0.24, 0.6, z], [0.22, 0.44, z]], 0.018, 8)), steel); }
}
/* 大廳內部：石板地、兩排店面、簷口燈帶、時刻表、驗票閘門與鋼拱玻璃頂 */
function glassNave(K, look, r) {
  const { hx, spring } = NAVE, w = 3.6, R = 3.72, len = hx * 2 - 0.5, M = (g, c, ...a) => K.M(as(CLEAN, g), c, ...a), stone = 0xe3d9c6;
  K.M(as(SK.flag, Bx(hx * 2 + 0.2, 0.06, w * 2)), 0xb9b0a0, 0, -0.005, 0); for (const s of [-1, 1]) K.M(as(SK.flag, Bx(hx * 2 + 0.2, 0.062, 0.34)), 0x6f6a62, 0, -0.002, s * 2.95); K.M(as(SK.flag, Bx(0.34, 0.062, 5.6)), 0x6f6a62, 0, -0.002, 0);
  for (const s of [-1, 1]) {
    const k = turnKit(K, 0, 0, s * w, s > 0 ? Math.PI : 0), shops = [-2.05, 2.05].map(x => ({ x, y: 0.12, w: 3.3, h: 2.7, rise: 0 })), up = [-2.9, 0, 2.9].map(x => ({ x, y: 4.0, w: 1.6, h: 2.5, rise: 0.8, cols: 2, rows: 2 }));
    wallWith(k.M, null, hx * 2, -0.1, spring + 0.1, [...shops, ...up], stone, SK.plaster); for (const o of up) sash(k.M, k.W, o, look.frame, look.dress, true);
    shops.forEach((o, i) => { k.W(new THREE.PlaneGeometry(3.3, 2.7), 0, o.x, 1.47, -0.1); for (const x of [-1.62, -0.55, 0.55, 1.62]) k.M(as(CLEAN, Bx(0.06, 2.7, 0.1)), look.frame, o.x + x, 1.47, -0.06); k.M(as(CLEAN, RB(3.5, 0.46, 0.2, 0.02)), SHOP_TINT[(s > 0 ? 2 : 0) + i], o.x, 3.05, 0.04); k.T(new THREE.PlaneGeometry(0.88, 0.44), NAME_UV.shop((s > 0 ? 2 : 0) + i), o.x, 3.05, 0.143); k.L(Bx(3.3, 0.04, 0.05), 0, o.x, 2.8, 0.12); });
    for (const [h, d, y] of [[0.16, 0.2, 3.5], [0.22, 0.34, spring - 0.12], [0.1, 0.44, spring + 0.03]]) k.M(as(SK.plaster, RB(len, h, d, 0.02)), look.dress, 0, y, d / 2 - 0.05); k.L(Bx(len - 0.2, 0.05, 0.05), 0, 0, spring + 0.13, 0.2);
    K.S(as(SK.stone, Bx(len + 0.3, 1.3, 0.86)), look.base, 0, spring + 0.28, s * 4.29); K.S(as(SK.plaster, RB(len + 0.3, 0.1, 0.98, 0.02)), look.dress, 0, spring + 0.97, s * 4.29);
  }
  /* 半圓的玻璃頂 */
  K.G(Cy(R, R, len, 40, true, 0, Math.PI).rotateZ(Math.PI / 2), 0, 0, spring, 0);
  for (let i = 0; i <= 6; i++) M(arcBand(R - 0.24, R - 0.02, -Math.PI / 2, Math.PI / 2, i % 6 ? 0.1 : 0.2, 36).rotateY(Math.PI / 2), look.steel, (i / 6 - 0.5) * (len - 0.2), spring, 0);
  for (let i = 1; i < 14; i++) { const a = -Math.PI / 2 + Math.PI * i / 14; M(Bx(len, 0.05, i === 7 ? 0.2 : 0.07), look.steel, 0, spring + Math.cos(a) * (R - 0.05), Math.sin(a) * (R - 0.05), a); }
  /* 吊掛的時刻表與圓環燈 */
  for (const s of [-1, 1]) M(limb([0, 5.6, s * 1.7], [0, spring + Math.sqrt(R * R - 2.89) - 0.2, s * 1.7], 0.02, 0.02, 6), look.steel, 0, 0, 0); M(RB(0.24, 1.7, 4.9, 0.03), 0x14181b, 0, 4.8, 0); for (const s of [1, -1]) K.D(new THREE.PlaneGeometry(4.7, 1.54).rotateY(s * Math.PI / 2), null, s * 0.126, 4.8, 0);
  for (const x of [-2.4, 2.4]) { K.L(new THREE.TorusGeometry(1.05, 0.045, 8, 48).rotateX(Math.PI / 2), 0, x, 7.6, 0); M(new THREE.TorusGeometry(1.05, 0.06, 8, 48).rotateX(Math.PI / 2), look.steel, x, 7.67, 0); for (let i = 0; i < 3; i++) M(limb([x + Math.sin(i * 2.094) * 1.05, 7.7, Math.cos(i * 2.094) * 1.05], [x, 10.7, 0], 0.008, 0.008, 4), look.steel, 0, 0, 0); }
  /* 驗票閘門 */
  for (let i = 0; i < 5; i++) { const z = -1.9 + i * 0.95; K.N(as(CLEAN, RB(1.35, 1.0, 0.2, 0.05)), 0xc4c9cc, 2.7, 0.52, z); K.N(as(CLEAN, RB(1.2, 0.03, 0.14, 0.01)), look.sign, 2.7, 1.04, z); K.L(Bx(0.02, 0.05, 0.12), 0, 3.385, 0.85, z); if (i < 4) for (const s of [-1, 1]) K.G(as(SK.glass, Bx(0.02, 0.75, 0.33)), 0, 2.7, 0.6, z + 0.475 + s * 0.2); }
  for (const s of [-1, 1]) { pottedTree(K.N, -2.6, s * 2.5, 2.4, r); benchModern(turned(K.N, -0.7, 0.03, s * 2.2, s * Math.PI / 2), look.steel); }
}
/* 鐘塔：石砌塔身、四面鐘，頂上是會亮的玻璃燈室和銅皮尖頂 */
function clockTower(K, look, r) {
  const { wall, skin, dress, frame, copper } = look, S = (g, ...a) => K.S(as(SK.plaster, g), dress, ...a), y0 = 7.9, hs = 1.55;
  for (let i = 0; i < 4; i++) {
    const ry = i * Math.PI / 2, k = turnKit(K, Math.sin(ry) * hs, 0, Math.cos(ry) * hs, ry), o = { x: 0, y: 9.4, w: 0.85, h: 2.2, rise: 0.425, cols: 1, rows: 2 };
    wallWith(k.S, null, i % 2 ? hs * 2 : hs * 2 - 0.68, y0, 15.2, [o], wall, skin); sash(k.S, k.W, o, frame, dress, true);
    k.S(as(SK.plaster, latheZ([[0.98, 0], [1.2, 0], [1.24, 0.06], [1.16, 0.14], [1.0, 0.14], [0.98, 0.08]], 44)), dress, 0, 13.7, 0); k.C(new THREE.CircleGeometry(1.0, 44), 0, 0, 13.7, 0.06);
    for (let j = 0; j < 7; j++) k.S(as(SK.plaster, Bx(0.2, 0.2, 0.24)), dress, (j - 3) * 0.44, 15.12, 0.12);
    /* 燈室的玻璃 */
    k.G(new THREE.PlaneGeometry(1.9, 1.75), 0, 0, 16.55, -0.55); for (const x of [-0.95, 0, 0.95]) k.M(as(CLEAN, Bx(x ? 0.12 : 0.05, 1.85, x ? 0.12 : 0.06)), frame, x, 16.55, -0.55); k.M(as(CLEAN, Bx(1.95, 0.06, 0.07)), frame, 0, 16.55, -0.55);
  }
  cornerStones(K, hs, hs, y0 + 0.2, 15.0, dress, r);
  for (const [w, h, y] of [[3.4, 0.16, 12.25], [3.56, 0.1, 12.38], [3.5, 0.14, 15.3], [3.86, 0.16, 15.45], [3.6, 0.14, 15.6], [2.5, 0.2, 15.7]]) S(RB(w, h, w, 0.03), 0, y, 0);
  K.L(Cy(0.42, 0.42, 1.2, 20), 0, 0, 16.45, 0); K.M(as(CLEAN, RB(2.6, 0.2, 2.6, 0.03)), frame, 0, 17.5, 0);
  const cap = (g, ...a) => K.S(as(CLEAN, g), copper, ...a); cap(new THREE.ConeGeometry(2.0, 3.0, 4, 1), 0, 19.1, 0, 0, Math.PI / 4); cap(RB(2.9, 0.12, 2.9, 0.03), 0, 17.62, 0);
  for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2; cap(limb([Math.sin(a) * 2.0, 17.62, Math.cos(a) * 2.0], [0, 20.6, 0], 0.05, 0.04, 6), 0, 0, 0); for (const q of [-0.5, 0, 0.5]) { const b = i * Math.PI / 2, k = 1.42, X = q * 1.4; cap(limb([Math.sin(b) * k + Math.cos(b) * X, 17.62, Math.cos(b) * k - Math.sin(b) * X], [Math.sin(b) * k * Math.abs(q) + Math.cos(b) * X, 20.62 - 3.0 * Math.abs(q), Math.cos(b) * k * Math.abs(q) - Math.sin(b) * X], 0.022, 0.022, 4), 0, 0, 0); } }
  K.S(as(CLEAN, lathe([[0.14, 0], [0.1, 0.12], [0.16, 0.26], [0.1, 0.4], [0.03, 0.55], [0.018, 1.7], [0, 1.72]], 16)), 0xb98f3c, 0, 20.5, 0);
}

/* ---------- 兩側的玻璃候車廳 ---------- */
const GLASS_WING = { hx: 3.5, post: 3.7, rise: 1.3 };
function glassWing(K, look, r, busy) {
  const { hx, post, rise } = GLASS_WING, hz = WING.len / 2 + 0.45, R = (hx * hx + rise * rise) / (2 * rise), cy = post + rise - R, lip = Math.asin((hx + 0.55) / R), M = (g, c, ...a) => K.M(as(CLEAN, g), c, ...a), { steel, frame } = look;
  footing(K, hx - 0.05, hz, look); K.M(as(SK.flag, Bx(hx * 2, 0.06, hz * 2)), 0xb9b0a0, 0, -0.005, 0); K.M(as(SK.flag, Bx(0.3, 0.062, hz * 2)), 0x6f6a62, 0, -0.002, 0);
  K.G(Cy(R, R, hz * 2, 48, true, Math.PI - lip, lip * 2).rotateX(Math.PI / 2), 0, 0, cy, 0);
  for (let i = 0; i <= 8; i++) { const z = (i / 8 - 0.5) * (hz * 2 - 0.3), main = i % 2 === 0; M(arcBand(R - (main ? 0.3 : 0.14), R - 0.02, -lip, lip, main ? 0.12 : 0.06, 20), steel, 0, cy, z); if (!main) continue; for (const s of [-1, 1]) { M(RB(0.2, post - 0.05, 0.14, 0.02), steel, s * (hx - 0.18), post / 2, z); M(limb([s * (hx - 0.2), post - 0.9, z], [s * (hx - 1.15), post + 0.42, z], 0.045, 0.03, 8), steel, 0, 0, 0); } M(limb([-(hx - 1.15), post + 0.42, z], [hx - 1.15, post + 0.42, z], 0.014, 0.014, 6), frame, 0, 0, 0); }
  for (let i = 0; i <= 10; i++) { const a = lerp(-lip, lip, i / 10); M(Bx(i % 10 ? 0.06 : 0.16, i % 10 ? 0.06 : 0.16, hz * 2), steel, Math.sin(a) * (R - 0.05), cy + Math.cos(a) * (R - 0.05), 0, 0, 0, -a); }
  for (const s of [1, -1]) {
    const k = turnKit(K, s * hx, 0, 0, s * Math.PI / 2), m = (g, ...a) => k.M(as(CLEAN, g), frame, ...a), w = hz * 2 - 0.1;
    k.G(new THREE.PlaneGeometry(w, post - 0.1), 0, 0, post / 2 + 0.05, 0); if (s < 0) k.S(as(SK.plaster, RB(w, 0.42, 0.3, 0.03)), look.dress, 0, 0.18, 0);
    else { const d = w / 8; for (const e of [-1, 1]) { k.S(as(SK.plaster, RB(w / 2 - d, 0.42, 0.3, 0.03)), look.dress, e * (w / 4 + d / 2), 0.18, 0); m(Bx(0.1, 2.7, 0.18), e * d, 1.4, 0); m(Bx(d - 0.1, 0.14, 0.09), e * d / 2, 0.12, 0); k.M(as(CLEAN, limb([e * 0.13, 0.85, 0.12], [e * 0.13, 1.8, 0.12], 0.02, 0.02, 10)), 0xc9cdcf, 0, 0, 0); } } /* 朝月台的那一面有門 */
    for (let i = 0; i <= 8; i++) m(Bx(0.055, post - 0.35, 0.13), (i / 8 - 0.5) * (w - 0.06), post / 2 + 0.15, 0); for (const [y, h] of [[2.75, 0.09], [post - 0.05, 0.16]]) m(Bx(w, h, 0.15), 0, y, 0); for (const e of [-1, 1]) m(Bx(s > 0 ? w * 3 / 8 : w / 2, 0.08, 0.15), e * (s > 0 ? w * 5 / 16 : w / 4), 0.42, 0);
    K.L(Bx(0.05, 0.04, hz * 2 - 1), 0, s * (hx - 0.42), post - 0.02, 0);
  }
  /* 候車椅、小樹、咖啡吧 */
  for (const z of [-3.6, 3.6]) pottedTree(K.N, 0, z, 2.2, r); for (const z of [-1.1, 1.1]) for (const s of [-1, 1]) benchModern(turned(K.N, s * 0.42, 0.03, z, s > 0 ? 0 : Math.PI), steel);
  if (busy) {
    const N = (g, c, ...a) => K.N(as(CLEAN, g), c, ...a), x = -2.3; K.N(as(SK.wood, RB(0.75, 1.05, 3.4, 0.03)), 0xa87848, x, 0.55, 0); K.N(as(SK.plaster, RB(0.9, 0.06, 3.6, 0.02)), 0xf0ece2, x, 1.1, 0); N(RB(0.5, 0.42, 0.7, 0.05), 0xb9bdbf, x, 1.34, 0.9); N(RB(0.5, 0.36, 1.1, 0.03), 0x2a3034, x, 1.31, -0.6); for (let i = 0; i < 5; i++) N(lathe([[0, 0], [0.05, 0], [0.055, 0.1], [0, 0.1]], 10), 0xf3efe6, x + 0.2, 1.13, 0.2 + i * 0.11);
    for (const z of [-1.1, 0, 1.1]) { N(lathe([[0.02, 0.26], [0.05, 0.22], [0.19, 0], [0.17, 0], [0, 0.2]], 20), look.sign, x, 2.35, z); K.L(Sp(0.07, 10, 8), 0, x, 2.35, z); N(limb([x, 2.58, z], [x, post + 0.7, z], 0.008, 0.008, 4), 0x2a3034, 0, 0, 0); }
    for (const z of [-2.0, 2.0]) { N(lathe([[0.2, 0], [0.2, 0.02], [0.03, 0.05], [0.03, 0.7], [0.36, 0.72], [0.36, 0.75], [0, 0.75]], 24), 0xf0ece2, 2.2, 0.02, z); for (const s of [-1, 1]) { N(lathe([[0.16, 0], [0.16, 0.02], [0.025, 0.04], [0.025, 0.43]], 14), 0x2a3034, 2.2, 0.02, z + s * 0.62); K.N(as(SK.wood, lathe([[0, 0.43], [0.18, 0.43], [0.18, 0.47], [0, 0.47]], 20)), 0xa87848, 2.2, 0.02, z + s * 0.62); } }
  }
}

/* ---------- 組合 ---------- */
/* 主體。f 是站房中心（月台高度的座標系：+x 朝月台，y=0 是地板） */
function mainHall(kit, f, look, st, r) {
  const K = kit.at(f, f.y + 1.07), top = 8.0, { hx } = NAVE, hw = hx + 0.42, H = 2.35, R = hw / 0.866, tower = r() < 0.5 ? -1 : 1;
  footing(K, hx, HALL.half, look); glassNave(K, look, r); for (const s of [1, -1]) archPortal(turnKit(K, s * hx, 0, 0, s * Math.PI / 2), look, s > 0, r);
  for (const e of [-1, 1]) {
    const z0 = e * (NAVE.out + HALL.half) / 2, w = HALL.half - NAVE.out + 0.06;
    for (const s of [1, -1]) stoneFace(turnKit(K, s * hx, 0, z0, s * Math.PI / 2), w, { low: [-1.12, 1.12], high: [-1.12, 1.12], lw: 1.4, lh: 3.1, hw: 1.15, hh: 1.95, top, wrap: 0.1 }, look, r);
    const wing = st.wing[e < 0 ? 0 : 1], G = turnKit(K, 0, 0, e * HALL.half, e > 0 ? 0 : Math.PI);
    stoneFace(G, hx * 2 - 0.68, { low: wing ? [] : [-2.4, 2.4], high: [-2.3, 0, 2.3], lw: 1.4, lh: 3.1, hw: 1.15, hh: 1.95, top, door: 0, wrap: 0.94 }, look, r);
    cornerStones(K, hx, HALL.half, 4.9, top - 0.6, look.dress, r, [e]);
    roofOn(skinOf(K.S, { [look.wall]: look.skin }), 'z', R, 4.96, H / (1.5 * R), look.roof, 0, top + 0.1, e * 7.28, look.wall, 0.36); pediment(G, hw, H, top + 0.1, look);
  }
  clockTower(turnKit(K, 0, 0, tower * 7.05, 0), look, r);
  streetSteps(K, look, st, f, r);
}
/* 面向市街的石階，一階一階往下，直到碰到地面 */
function streetSteps(K, look, st, f, r) {
  const G = turned(K.S, -NAVE.hx, 0, 0, -Math.PI / 2), w = 6.6, land = 2.1; let n = 1; while (n < 26) { const e = frameAt(st.sc, 15 + NAVE.hx + land + (n - 0.5) * 0.36); if (f.y + 1.07 - n * 0.17 < terrainH(e.x, e.z) + 0.1) break; n++; }
  const X1 = land + n * 0.36, y1 = -n * 0.17; G(as(SK.flag, RB(w, 1.6, land, 0.02)), 0xb3a995, 0, -0.8, land / 2); for (let i = 0; i < n; i++) G(as(SK.flag, RB(w, 0.6, 0.4, 0.02)), 0xaaa08d, 0, -0.3 - (i + 1) * 0.17, land + (i + 0.5) * 0.36);
  for (const s of [-1, 1]) {
    G(as(SK.stone, sidePlate([[0, 0.45], [land + 0.1, 0.45], [X1, y1 + 0.45], [X1, y1 - 1.5], [0, y1 - 1.5]], [], 0.36)), look.base, s * (w / 2 + 0.18), 0, 0); const c = Math.atan2(-y1, X1 - land - 0.1); G(as(SK.plaster, RB(0.5, 0.12, land + 0.14, 0.03)), look.dress, s * (w / 2 + 0.18), 0.5, land / 2 + 0.05); G(as(SK.plaster, RB(0.5, 0.12, Math.hypot(X1 - land - 0.1, y1) + 0.06, 0.03)), look.dress, s * (w / 2 + 0.18), 0.5 + y1 / 2, (land + 0.1 + X1) / 2, c);
    G(as(SK.plaster, lathe([[0.28, 0], [0.32, 0.06], [0.24, 0.14], [0.35, 0.44], [0.44, 0.52], [0.38, 0.54], [0, 0.5]], 26)), look.dress, s * (w / 2 + 0.18), 0.55, land - 0.45); blooms(G, s * (w / 2 + 0.18), 1.12, land - 0.45, 0.7, 0.7, r, [0xc93f56, 0xf2dcc0], 90);
  }
  for (const x of [-1.1, 1.1]) { const p = [[x, 0.95, land - 0.3], [x, 0.95, land], [x, y1 + 0.95, X1]]; for (let i = 0; i < 2; i++) G(as(CLEAN, limb(p[i], p[i + 1], 0.025, 0.025, 8)), 0xb9bdbf); for (let q = 0; q <= n; q += 3) G(as(CLEAN, limb([x, -q * 0.17 - 0.1, land + q * 0.36], [x, 0.95 - q * 0.17, land + q * 0.36], 0.018, 0.018, 6)), 0xb9bdbf); }
}
/* 端亭：兩層石樓，山牆朝著月台和街道。e 是哪一頭 */
function endHouse(K, look, e, r) {
  const { hx } = PAVILION, hz = PAVILION.len / 2, top = 7.6, hw = hz + 0.45, H = 3.2, R = hw / 0.866, g = { lw: 1.4, lh: 3.1, hw: 1.15, hh: 1.75, top };
  footing(K, hx, hz, look);
  for (const s of [1, -1]) { const G = turnKit(K, s * hx, 0, 0, s * Math.PI / 2); stoneFace(G, hz * 2, { ...g, low: s > 0 ? [-2.5, 2.5] : [-2.4, 0, 2.4], high: [-2.4, 0, 2.4], door: s > 0 ? 0 : undefined }, look, r); pediment(G, hw, H, top + 0.1, look); }
  for (const s of [1, -1]) stoneFace(turnKit(K, 0, 0, s * hz, s > 0 ? 0 : Math.PI), hx * 2 - 0.68, { ...g, low: s === e ? [-2.2, 0, 2.2] : [], high: s === e ? [-2.2, 0, 2.2] : [], door: s === e ? undefined : 0, wrap: 0.94 }, look, r);
  cornerStones(K, hx, hz, 4.9, top - 0.6, look.dress, r); roofOn(skinOf(K.S, { [look.wall]: look.skin }), 'x', R, hx * 2 + 0.75, H / (1.5 * R), look.roof, 0, top + 0.1, 0, look.wall, 0.36);
}
/* 各地的石材與鋼材：城鎮是石灰岩或紅磚，北方是花崗岩配綠銅頂，沙漠是砂岩配陶瓦與古銅色鋼構 */
function stationLook(nord, west, pick, roof) {
  const L = west ? { wall: 0xcda673, dress: 0xe0c69c, rustic: 0xc29a68, base: 0xa07c54, roof: 0x9c5438, copper: 0x7a4c30, steel: 0x6a5240, frame: 0x3b2c22, soffit: 0xb58c64, sign: 0x6b3a22 }
    : nord ? { wall: 0xa6a49c, dress: 0xc6c2b6, rustic: 0x979590, base: 0x7d7b75, roof: 0x3a3f45, copper: 0x5f9484, steel: 0xe4e7e6, frame: 0x262d31, soffit: 0xd0a06a, sign: 0x1f4a3f }
    : { ...[{ wall: 0xd9cbae, dress: 0xe8dfca, rustic: 0xcdbf9f }, { wall: 0x9c5a45, skin: SK.brick, dress: 0xe0d3b8, rustic: 0xd2c4a4 }, { wall: 0xcfbd95, dress: 0xe3d6b8, rustic: 0xc3b088 }, { wall: 0xcdc9be, dress: 0xe4e0d6, rustic: 0xbfbbaf }][pick], base: 0x958a78, roof: [0x4a5a6a, 0x3d444b, 0x56606a][roof], copper: 0x5f9484, steel: 0xe4e7e6, frame: 0x2a3136, soffit: 0xd0a06a, sign: 0x173a63 };
  return { skin: SK.plaster, ...L };
}
