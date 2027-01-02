/* 城市草皮：街道、房屋和公園旁邊有人修剪的草地。一張半公尺一格的圖記下哪裡是草皮、割草機來回走的條紋；
   地表照它上色（見 terrain.js），近處再鋪上一片片短短的草葉。圖以外的地方是自然草地 */
'use strict';

/* 圖上每一格的四個數字：是不是草皮、割草的條紋、這一家草皮的深淺、保留。plots 是要用同一個方向割的大塊草地：{x, z, ry, hw, hd} */
const LAWN = { n: 1760, cell: 0.5, from: { value: new THREE.Vector2() }, plots: [], map: null };
LAWN.map = new THREE.DataTexture(new Uint8Array(LAWN.n ** 2 * 4), LAWN.n, LAWN.n, THREE.RGBAFormat);
LAWN.map.generateMipmaps = true; LAWN.map.minFilter = THREE.LinearMipmapLinearFilter; LAWN.map.magFilter = THREE.LinearFilter; LAWN.map.anisotropy = 8;
function lawnCell(x, z) { const i = Math.floor((x - LAWN.from.value.x) / LAWN.cell), j = Math.floor((z - LAWN.from.value.y) / LAWN.cell); return i < 0 || j < 0 || i >= LAWN.n || j >= LAWN.n ? 0 : (j * LAWN.n + i) * 4; }
/* 這裡是不是有人修剪的草皮 */
const onLawn = (x, z) => LAWN.map.image.data[lawnCell(x, z)] > 127;

/* 房子和街道都蓋好之後才畫這張圖。houses 是每棟房子的 [x, y, z, 轉向] */
function buildLawn(houses) {
  const { n, cell, plots } = LAWN, data = LAWN.map.image.data, M = TOWN_MAP, N = M.n, off = (N - n * cell) / 2, wavy = makeNoise(mulberry32(seed ^ 0x1a35));
  data.fill(0); LAWN.from.value.set(M.x + off, M.z + off);
  /* 每一格離最近的房子或鋪面多遠（公尺） */
  const far = new Float32Array(N * N).fill(99); for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k++) if (M.c[k] & 1 && passGap(M.x + i, M.z + j) > 2.5 && !onRoad(M.x + i, M.z + j, 1.5)) far[k] = 0; /* 城外的路旁邊是自然的草地 */
  const spread = (k, s) => { let d = far[k], v = far[k + s] + 1; if (v < d) d = v; v = far[k + s * N] + 1; if (v < d) d = v; v = far[k + s * N + s] + 1.414; if (v < d) d = v; v = far[k + s * N - s] + 1.414; if (v < d) d = v; far[k] = d; }; /* 從 s 那一側的鄰居傳過來 */
  for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) spread(j * N + i, -1);
  for (let j = N - 2; j > 0; j--) for (let i = N - 2; i > 0; i--) spread(j * N + i, 1);
  /* 每一家照自己房子的方向割草 */
  const facing = h => [h[0], h[2], Math.cos(h[3]), Math.sin(h[3]), Math.abs(h[0] * 7.31 + h[2] * 3.17) % 1], lots = houses.map(facing), near = new Nearby(24, 1), parks = plots.map(p => ({ ...p, c: Math.cos(p.ry), s: Math.sin(p.ry) })); lots.forEach((h, i) => near.add(h[0], h[1], i));
  const owner = (x, z) => { let best = null, d = 1e9; for (const i of near.at(x, z)) { const h = lots[i], e = (h[0] - x) ** 2 + (h[1] - z) ** 2; if (e < d) { d = e; best = h; } } return best; };
  for (let j = off; j < N - off; j++) for (let i = off; i < N - off; i++) {
    const away = far[j * N + i]; if (away > 24) continue; const x = M.x + i + 0.5, z = M.z + j + 0.5, q = groundCell(x, z); if (q < 0 || GROUND.town[q] < 0.5) continue;
    const reach = 13 + 11 * wavy(x / 27, z / 27, 2), much = smooth(reach, reach - 1.5, away) * smooth(0.5, 0.64, GROUND.town[q]) * smooth(0.17, 0.12, groundSteep(x, z)); if (much < 0.02) continue;
    /* 割草的方向：鐵道旁沿著鐵道，公園整塊一起割，其他的照最近的房子 */
    let rail = false, plot = null, wide = 1.5, c = 1, s = 0, no = 0; if (trackDist(x, z) < 20) { nearest(x, z); rail = NT_d < 13; if (rail) wide = 1.8; }
    if (!rail) { plot = parks.find(p => { const dx = x - p.x, dz = z - p.z; return Math.abs(dx * p.c - dz * p.s) < p.hw && Math.abs(dx * p.s + dz * p.c) < p.hd; }); if (plot) { wide = 2.2; c = plot.c; s = plot.s; } else { const h = owner(x, z); if (h) [, , c, s, no] = h; } }
    for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) {
      const X = x + (a - 0.5) * cell, Z = z + (b - 0.5) * cell, k = (((j - off) * 2 + b) * n + (i - off) * 2 + a) * 4; let line = X * c - Z * s; if (rail) { nearest(X, Z); line = NT_d; }
      data[k] = much * 255; data[k + 1] = 127.5 + 127.5 * clamp(Math.sin(line / wide * Math.PI) * 2.4, -1, 1); data[k + 2] = (plot || rail ? 0.5 : no) * 255;
    }
  }
  LAWN.map.needsUpdate = true;
}

/* 接在地表著色的最後：均勻的短草，一道深一道淺的割痕，近看有細細的草尖。
   割痕是草往兩邊倒造成的，所以遠看、斜看才明顯，腳邊反而看不太出來 */
const LAWN_GLSL = `
vec2 mownAt=(vTpP.xz-lawnFrom)*${(1 / (LAWN.n * LAWN.cell)).toFixed(8)},mownRim=abs(mownAt-0.5);vec4 mown=texture2D(lawnMap,mownAt);mown.r*=smoothstep(0.499,0.485,max(mownRim.x,mownRim.y)); /* 圖的邊緣淡掉，外面才不會被拉成一條綠帶 */
float nap=texture2D(tpTex,vTpP.xz*2.3).g,pile=texture2D(tpTex,vTpP.zx*0.71).g,close=exp(-away/26.);
vec3 carpet=vec3(0.100,0.162,0.045)*mix(vec3(0.92,0.97,0.86),vec3(1.08,1.03,1.10),mown.b);
carpet*=1.+(mown.g-0.5)*mix(0.44,0.24,close)+(macro-0.6)*0.22;
carpet*=mix(1.,0.40+0.95*nap,0.62*close+0.10)*mix(1.,0.66+0.54*pile,0.5)*mix(0.80,1.,smoothstep(3.,13.,away)); /* 腳邊看得到草葉之間的暗處 */
if(mown.r>0.01&&snug>0.){Photo f=photoFree(P_TURF,vTpP.xz*0.63,px.xz*0.63,py.xz*0.63,mid);carpet*=mix(1.,lumOf(f.c)/lumOf(PHOTO_AVG[P_TURF])*(0.75+0.5*f.h),0.8*snug);}
diffuseColor.rgb=mix(diffuseColor.rgb,carpet,mown.r);
landN=normalize(mix(landN,tn,mown.r));
tpV=mix(tpV,nap*0.09,mown.r);
`;

/* 近處的草葉：一片 0.8 公尺見方，每根只有一個小三角形，割得一樣高 */
const LAWN_TILE = (() => {
  const P = [], C = [], N = [], r = mulberry32(515), c = new THREE.Color(), n = 16;
  for (let i = 0; i < n * n; i++) {
    const x = ((i % n + r()) / n - 0.5) * 0.82, z = ((Math.floor(i / n) + r()) / n - 0.5) * 0.82, a = r() * 6.283, w = 0.008 + 0.006 * r(), h = 0.043 + 0.016 * r(), lean = 0.012 + 0.024 * r(), b = r() * 6.283, tone = 0.86 + 0.28 * r();
    P.push(x - Math.cos(a) * w, -0.01, z - Math.sin(a) * w, x + Math.cos(a) * w, -0.01, z + Math.sin(a) * w, x + Math.cos(b) * lean, h, z + Math.sin(b) * lean);
    for (const [cr, cg, cb] of [[0.175, 0.285, 0.080], [0.175, 0.285, 0.080], [0.350, 0.535, 0.165]]) { c.setRGB(cr, cg, cb).multiplyScalar(tone); C.push(c.r, c.g, c.b); }
    for (let k = 0; k < 3; k++) N.push(Math.cos(b) * 0.22, 1, Math.sin(b) * 0.22);
  }
  return bladeGeo({ P, C, N });
})();
const LAWN_KIND = [{ geo: LAWN_TILE, per: 1, mat: blowGrass(foliage(bladeMat()), [8, 15], 0.3, true) }];
GRASS.push(GR.lawn = { cs: 0.8, R: 3, kinds: LAWN_KIND, fill: fillLawn });
function fillLawn(wx, wz) {
  const cs = GR.lawn.cs, x = (wx + 0.5) * cs, z = (wz + 0.5) * cs; if (!onLawn(x, z) || !grassOk(x, z, terrainH(x, z))) return;
  const e = 0.4, d = LAWN.map.image.data, q = lawnCell(x, z), t = (0.93 + 0.14 * d[q + 2] / 255) * (0.88 + 0.24 * d[q + 1] / 255);
  dummy.position.set(x, groundY(x, z), z); dummy.quaternion.setFromUnitVectors(_up, _v3g.set(groundY(x - e, z) - groundY(x + e, z), 2 * e, groundY(x, z - e) - groundY(x, z + e)).normalize()).multiply(_q.setFromAxisAngle(_up, Math.floor(gh(wx, wz, 77) * 4) * Math.PI / 2)); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
  _gc.setRGB(t, t, t); sprout(0);
}
