/* 街道：路面、標線、標誌、號誌與街上的設施，以及「這裡能不能長草」的小鎮地圖 */
'use strict';

/* ---------- 小鎮地圖：1 公尺一格。1 是鋪面、3 是房子，不長草；2 是院子，只長草 ---------- */
const TOWN_MAP = { n: 1000, c: null, x: 0, z: 0 };
function resetTownMap(x, z) { TOWN_MAP.c = new Uint8Array(TOWN_MAP.n ** 2); TOWN_MAP.x = x - TOWN_MAP.n / 2; TOWN_MAP.z = z - TOWN_MAP.n / 2; }
function townSpot(x, z) {
  const M = TOWN_MAP; if (!M.c) return 0;
  const i = Math.floor(x - M.x), j = Math.floor(z - M.z); return i < 0 || j < 0 || i >= M.n || j >= M.n ? 0 : M.c[j * M.n + i];
}
/* 把一塊轉了 ry 的長方形記到地圖上；hw、hd 是半寬與半深 */
function blockGround(x, z, ry, hw, hd, as) {
  const M = TOWN_MAP, c = Math.cos(ry), s = Math.sin(ry), r = Math.ceil(Math.hypot(hw, hd)); if (!M.c) return;
  for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
    const X = Math.floor(x + i - M.x), Z = Math.floor(z + j - M.z), dx = X + 0.5 + M.x - x, dz = Z + 0.5 + M.z - z; if (X < 0 || Z < 0 || X >= M.n || Z >= M.n) continue;
    if (Math.abs(dx * c - dz * s) <= hw && Math.abs(dx * s + dz * c) <= hd) M.c[Z * M.n + X] = as || 1;
  }
}

/* ---------- 路面 ---------- */
/* 沿著軌道的街道。剖面 rows 與 ribbon() 相同；另外記下每個格點的位置，標線、車子和行人才能貼著路面 */
class Street {
  /* place(q, o) 傳回地面的位置，不給就沿著軌道 */
  constructor(sc, side, q0, q1, rows, place, gap) {
    Object.assign(this, { sc, side, q0, q1, rows, n: Math.max(1, Math.round((q1 - q0) / (gap || 2.2))) }); this.step = (q1 - q0) / this.n; this.P = [];
    for (let i = 0; i <= this.n; i++) {
      const q = q0 + this.step * i, f = place ? null : frameAt(sc + q, 0);
      this.P.push(rows.map(r => { if (place) { const p = place(q, r.o); p[1] += r.y; return p; } const x = f.x + f.sx * r.o * side, z = f.z + f.sz * r.o * side; return [x, terrainH(x, z) + r.y, z]; }));
    }
  }
  /* 路面上的一點；o 是離軌道的距離，超出街道兩端時沿著最後一格延伸 */
  at(q, o) {
    const u = (q - this.q0) / this.step, i = clamp(Math.floor(u), 0, this.n - 1), t = u - i, R = this.rows; let j = 0;
    while (j < R.length - 2 && R[j + 1].o <= o) j++;
    // 最外兩點是路緣石的垂直面，恰好站在邊界時取頂面。
    const width=R[j+1].o-R[j].o;
    const k = width ? clamp((o - R[j].o) / width, 0, 1) : 0, A = this.P[i], B = this.P[i + 1];
    return [0, 1, 2].map(e => lerp(lerp(A[j][e], A[j + 1][e], k), lerp(B[j][e], B[j + 1][e], k), t));
  }
  /* 把一部分路面壓低，接到別條路。k(q) 是 0–1 */
  sink(k) { this.P.forEach((row, i) => { const t = k(this.q0 + this.step * i); if (t > 0) row.forEach((p, j) => { if (this.rows[j].y > 0) p[1] -= t * (this.rows[j].y + 0.02); }); }); return this; }
  /* 往 o 變大的方向看的角度 */
  across(q) { const f = frameAt(this.sc + q, 0); return Math.atan2(f.sx * this.side, f.sz * this.side); }
  build(list) {
    const R = this.rows, col = c => R[c].k || 0;
    for (let j = 0; j + 1 < R.length; j++) {
      if (R[j].c === undefined) continue; const P = [], N = [], U = [];
      for (let i = 0; i < this.n; i++) {
        const p = [this.P[i][j], this.P[i][j + 1], this.P[i + 1][j + 1], this.P[i + 1][j]], q = this.q0 + i * this.step, uv = [[q, R[j].o], [q, R[j + 1].o], [q + this.step, R[j + 1].o], [q + this.step, R[j].o]];
        const d = p[1].map((v, k) => v - p[0][k]), t = p[3].map((v, k) => v - p[0][k]); let m = [d[1] * t[2] - d[2] * t[1], d[2] * t[0] - d[0] * t[2], d[0] * t[1] - d[1] * t[0]]; const l = Math.hypot(...m); if (l < 1e-6) continue; const up = m[1] < 0 ? -1 : 1; m = m.map(v => v / l * up);
        for (const e of up > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) { P.push(...p[e]); N.push(...m); U.push(uv[e][0], uv[e][1] + (Math.abs(m[1]) < 0.7 ? p[e][1] - p[0][1] : 0), col(j), 9); }
      }
      const g = rawGeo(P, N); g.setAttribute('surf', new THREE.Float32BufferAttribute(U, 4)); list.push([g, R[j].c]);
    }
  }
}

/* 標線：貼在路面上的薄片，磨損的地方露出柏油 */
const paintMat = (() => {
  const m = keep(TM({ vertexColors: true, roughness: 0.62, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, side: THREE.DoubleSide }));
  m.onBeforeCompile = sh => {
    sh.uniforms.tpTex = { value: OBJ_TEX }; sh.vertexShader = 'varying vec3 vAt;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = 'uniform sampler2D tpTex; varying vec3 vAt;\n' + sh.fragmentShader.replace('#include <color_fragment>', `float worn = texture2D(tpTex, vAt.xz * 0.9).g * 0.55 + texture2D(tpTex, vAt.zx * 0.13).g * 0.45;
      if (worn < 0.545) discard; diffuseColor.rgb *= 0.55 + 0.55 * worn;\n#include <color_fragment>`);
  };
  m.customProgramCacheKey = () => 'roadpaint'; return m;
})();
const LINE_W = 0xe6e3d8, LINE_Y = 0xd9a92c;
/* 四個角 a b c d（逆時針）的一片標線 */
function paintQuad(list, a, b, c, d, col) {
  const up = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) > 0, P = []; for (const p of up ? [a, b, c, a, c, d] : [a, c, b, a, d, c]) P.push(p[0], p[1] + 0.008, p[2]);
  const g = rawGeo(P, [].concat(...Array(6).fill([0, 1, 0]))); list.push([g, col]);
}
/* 街道座標裡的長方形標線；每 1.1 公尺切一段，跟著路面起伏 */
function mark(list, st, q0, q1, o0, o1, col) {
  const n = Math.max(1, Math.ceil(Math.abs(q1 - q0) / 1.1)), m = Math.max(1, Math.ceil(Math.abs(o1 - o0) / 1.1));
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = lerp(q0, q1, i / n), b = lerp(q0, q1, (i + 1) / n), c = lerp(o0, o1, j / m), d = lerp(o0, o1, (j + 1) / m); paintQuad(list, st.at(a, c), st.at(a, d), st.at(b, d), st.at(b, c), col); }
}

/* ---------- 標誌牌：全部畫在同一張圖上 ---------- */
const SIGN_FONT = '"Microsoft JhengHei","PingFang TC","Noto Sans TC",sans-serif';
const SIGN = { limit: 0, stop: 1, park: 2, cross: 3, kids: 4, rail: 5, noEntry: 6, walkers: 7, bus: 8, slow: 9, round: 10, bike: 11, chevron: 12, look: 13, warn: 14, tow: 15 };
const SHOP_NAMES = ['小麥麵包店', '晴天咖啡', '山腳書店', '花見花坊', '老街茶行', '月光鐘錶', '風鈴文具', '森林藥局', '河畔餐館', '手作糕餅', '小熊玩具', '銀杏理髮'];
const signCanvas = document.createElement('canvas'); signCanvas.width = 2048; signCanvas.height = 1024;
/* 簡筆的行人；k 是跨步的大小 */
function drawWalker(g, x, y, s, k) {
  g.save(); g.translate(x, y); g.scale(s, s); g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); g.arc(0, -34, 8, 0, 7); g.fill(); const L = (w, ...p) => { g.lineWidth = w; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); };
  L(13, 0, -18, 0, 4); L(8, 0, 4, 9 * k, 20, 15 * k, 40); L(8, 0, 4, -6 * k, 21, -17 * k, 37); L(6, 0, -19, 12 * k, -8, 17 * k, 3); L(6, 0, -19, -11 * k, -7, -8 * k, 5); g.restore();
}
{
  const g = signCanvas.getContext('2d'), cell = (i, f) => { g.save(); g.translate((i % 4) * 256 + 128, Math.floor(i / 4) * 256 + 128); g.textAlign = 'center'; g.textBaseline = 'middle'; f(); g.restore(); };
  const disc = (r, c) => { g.fillStyle = c; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); }, box = (s, c, r) => { g.fillStyle = c; g.beginPath(); const h = s / 2; r = r || 18; g.moveTo(-h + r, -h); g.arcTo(h, -h, h, h, r); g.arcTo(h, h, -h, h, r); g.arcTo(-h, h, -h, -h, r); g.arcTo(-h, -h, h, -h, r); g.fill(); };
  const tri = () => { for (const [s, c] of [[1, '#c02a22'], [0.70, '#f3eee0']]) { g.fillStyle = c; g.strokeStyle = c; g.lineWidth = 16 * s; g.lineJoin = 'round'; g.beginPath(); g.moveTo(0, -98 * s + 6 * (1 - s)); g.lineTo(108 * s, 88 * s); g.lineTo(-108 * s, 88 * s); g.closePath(); g.fill(); g.stroke(); } };
  const word = (t, px, c, y) => { g.fillStyle = c; g.font = 'bold ' + px + 'px ' + SIGN_FONT; g.fillText(t, 0, y || 6); };
  cell(0, () => { disc(118, '#c02a22'); disc(88, '#f6f2e6'); word('30', 118, '#16181a', 8); });
  cell(1, () => { g.beginPath(); for (let i = 0; i < 8; i++) { const a = (i + 0.5) * Math.PI / 4; g.lineTo(Math.cos(a) * 122, Math.sin(a) * 122); } g.closePath(); g.fillStyle = '#f6f2e6'; g.fill(); g.save(); g.scale(0.92, 0.92); g.fillStyle = '#b8241d'; g.fill(); g.restore(); word('停', 138, '#f6f2e6'); });
  cell(2, () => { box(236, '#f3f0e6'); box(220, '#1d4f91', 14); word('P', 190, '#f6f2e6', 12); });
  cell(3, () => { box(236, '#f3f0e6'); box(220, '#1d4f91', 14); g.fillStyle = '#f6f2e6'; g.beginPath(); g.moveTo(0, -92); g.lineTo(98, 82); g.lineTo(-98, 82); g.fill(); g.fillStyle = g.strokeStyle = '#16181a'; drawWalker(g, 0, 22, 1.25, 1); for (let i = -2; i < 3; i++) g.fillRect(i * 30 - 9, 74, 18, 6); });
  cell(4, () => { tri(); g.fillStyle = g.strokeStyle = '#16181a'; drawWalker(g, 20, 32, 1.05, 1); drawWalker(g, -24, 44, 0.82, 1); });
  cell(5, () => { tri(); g.fillStyle = '#16181a'; for (const x of [-45, -15, 15, 45]) { g.beginPath(); g.moveTo(x - 10, 70); g.lineTo(x - 10, 0); g.lineTo(x, -14); g.lineTo(x + 10, 0); g.lineTo(x + 10, 70); g.fill(); } g.fillRect(-64, 14, 128, 11); g.fillRect(-64, 46, 128, 11); });
  cell(6, () => { disc(120, '#f6f2e6'); disc(112, '#b8241d'); g.fillStyle = '#f6f2e6'; g.fillRect(-78, -19, 156, 38); });
  cell(7, () => { disc(120, '#f6f2e6'); disc(112, '#1d4f91'); g.fillStyle = g.strokeStyle = '#f6f2e6'; drawWalker(g, 24, 4, 1.5, 0.8); drawWalker(g, -36, 22, 1.05, 0.8); });
  cell(8, () => { box(236, '#f3f0e6'); box(220, '#2f6b4a', 14); g.fillStyle = '#f6f2e6'; g.fillRect(-72, -64, 144, 98); g.fillRect(-52, 34, 24, 18); g.fillRect(28, 34, 24, 18); g.fillStyle = '#2f6b4a'; g.fillRect(-58, -48, 116, 42); for (const x of [-50, 50]) { g.beginPath(); g.arc(x, 14, 9, 0, 7); g.fill(); } word('公車', 46, '#f6f2e6', 82); });
  cell(9, () => { g.save(); g.scale(1, 1); word('慢', 236, '#e8e5da', 8); g.restore(); });
  cell(10, () => { disc(120, '#f6f2e6'); disc(112, '#1d4f91'); g.strokeStyle = g.fillStyle = '#f6f2e6'; g.lineWidth = 19; for (let i = 0; i < 3; i++) { g.save(); g.rotate(-i * 2.094); g.beginPath(); g.arc(0, 0, 60, 1.75, 0.3, true); g.stroke(); g.beginPath(); g.moveTo(88, 26); g.lineTo(32, 20); g.lineTo(66, -26); g.fill(); g.restore(); } });
  cell(11, () => { disc(120, '#f6f2e6'); disc(112, '#1d4f91'); g.strokeStyle = '#f6f2e6'; g.lineWidth = 9; for (const x of [-46, 46]) { g.beginPath(); g.arc(x, 24, 32, 0, 7); g.stroke(); } g.beginPath(); g.moveTo(-46, 24); g.lineTo(-18, -28); g.lineTo(30, -28); g.lineTo(46, 24); g.moveTo(-18, -28); g.lineTo(4, 24); g.lineTo(30, -28); g.moveTo(-46, 24); g.lineTo(4, 24); g.moveTo(30, -28); g.lineTo(24, -50); g.lineTo(44, -52); g.moveTo(-32, -40); g.lineTo(-8, -40); g.stroke(); });
  cell(12, () => { box(250, '#c79a24', 6); g.fillStyle = '#16181a'; for (let i = -2; i < 3; i++) { g.save(); g.beginPath(); g.rect(-122, -122, 244, 244); g.clip(); g.beginPath(); g.moveTo(i * 100 - 60, 125); g.lineTo(i * 100 - 10, 125); g.lineTo(i * 100 + 90, -125); g.lineTo(i * 100 + 40, -125); g.fill(); g.restore(); } });
  cell(13, () => { box(244, '#c79a24', 10); box(224, '#f3eee0', 8); word('停 看 聽', 62, '#16181a', -52); g.fillStyle = '#b8241d'; g.fillRect(-98, -8, 196, 6); word('小心火車', 48, '#b8241d', 46); });
  cell(14, () => { g.save(); g.rotate(Math.PI / 4); box(164, '#c79a24', 12); g.restore(); word('!', 150, '#16181a', 4); });
  cell(15, () => { disc(120, '#f6f2e6'); disc(110, '#b8241d'); disc(86, '#1d4f91'); g.save(); g.rotate(Math.PI / 4); g.fillStyle = '#b8241d'; g.fillRect(-100, -13, 200, 26); g.rotate(Math.PI / 2); g.fillRect(-100, -13, 200, 26); g.restore(); });
  /* 店名：木板與琺瑯板兩種底 */
  const tones = [['#5a3420', '#f0dfb8'], ['#2f4a3f', '#f2ead2'], ['#efe5cc', '#5a2f22'], ['#31465c', '#f0e6cc'], ['#7a2e22', '#f4e6c4'], ['#e9dcc0', '#2f4a3f']];
  SHOP_NAMES.forEach((name, i) => {
    const x = 1024 + (i % 2) * 512, y = Math.floor(i / 2) * 128, [bg, fg] = tones[(i * 5 + 1) % 6], r = mulberry32(i + 3); g.fillStyle = bg; g.fillRect(x, y, 512, 128);
    for (let k = 0; k < 60; k++) { g.fillStyle = 'rgba(0,0,0,' + (0.02 + r() * 0.05) + ')'; g.fillRect(x + r() * 512, y, 1 + r() * 60, 128); } g.strokeStyle = fg; g.lineWidth = 4; g.strokeRect(x + 11, y + 11, 490, 106);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 72px "Noto Serif TC","PMingLiU","Microsoft JhengHei",serif'; g.fillText([...name].join('\u200a'), x + 256, y + 68);
  });
}
const signAtlas = new THREE.CanvasTexture(signCanvas); signAtlas.anisotropy = 8;
const plateMat = (() => { /* 牌子的背面是灰色的鐵皮 */
  const m = keep(TM({ map: signAtlas, emissiveMap: signAtlas, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.4, alphaTest: 0.5, side: THREE.DoubleSide }));
  m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', 'if (!gl_FrontFacing) diffuseColor.rgb = vec3(0.40, 0.41, 0.42);\n#include <color_fragment>').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif (!gl_FrontFacing) totalEmissiveRadiance = vec3(0.0);'); };
  m.customProgramCacheKey = () => 'signplate'; return m;
})();
/* 右下角四格每張地圖重寫：路名與方向牌 */
function writeRoadNames(a, b) {
  const g = signCanvas.getContext('2d'); g.textBaseline = 'middle';
  [[a, 'Main Street'], [b, 'Market Street']].forEach(([t, en], i) => { const x = 1024 + i * 512, y = 768; g.fillStyle = '#e9e4d4'; g.fillRect(x, y, 512, 128); g.fillStyle = '#24503f'; g.fillRect(x + 8, y + 8, 496, 112); g.fillStyle = '#f2eedf'; g.textAlign = 'center'; g.font = 'bold 60px ' + SIGN_FONT; g.fillText([...t].join('\u2009'), x + 256, y + 48); g.font = '600 26px Georgia,serif'; g.fillText(en, x + 256, y + 97); });
  [['車站', 'STATION', '城堡', 'CASTLE'], ['市集', 'MARKET', '教堂', 'CHURCH']].forEach((t, i) => { const x = 1024 + i * 512, y = 896; g.fillStyle = '#efe9d8'; g.fillRect(x, y, 512, 128); g.fillStyle = '#3f2c1e'; g.fillRect(x + 7, y + 7, 498, 114);
    for (const s of [0, 1]) { const X = x + 128 + s * 256; g.fillStyle = '#f0e6cc'; g.textAlign = 'center'; g.font = 'bold 48px ' + SIGN_FONT; g.fillText(t[s * 2], X + (s ? -14 : 14), y + 50); g.font = '600 20px Georgia,serif'; g.fillText(t[s * 2 + 1], X + (s ? -14 : 14), y + 92); const e = s ? 1 : -1, ax = x + 256 + e * 220; g.beginPath(); g.moveTo(ax + e * 20, y + 64); g.lineTo(ax - e * 12, y + 40); g.lineTo(ax - e * 12, y + 88); g.fill(); } });
  signAtlas.needsUpdate = true;
}
/* 一片牌子：正面朝 +z。i 是標誌編號，或 {board: 右半邊的格號} */
function plateGeo(i, w, h) {
  const g = new THREE.PlaneGeometry(w, h).toNonIndexed(), uv = g.attributes.uv, k = i.board;
  for (let j = 0; j < uv.count; j++) { const u = uv.getX(j), v = uv.getY(j); if (k === undefined) uv.setXY(j, (i % 4 + 0.004 + u * 0.992) / 8, 1 - (Math.floor(i / 4) + 0.996 - v * 0.992) / 4); else uv.setXY(j, 0.5 + (k % 2 + 0.003 + u * 0.994) / 4, 1 - (Math.floor(k / 2) + 0.99 - v * 0.98) / 8); }
  return g;
}
/* 收集牌子，最後合成一個模型 */
class Plates {
  constructor() { this.P = []; this.N = []; this.U = []; }
  add(g, x, y, z, ry, rx) {
    dummy.position.set(x, y, z); dummy.rotation.set(rx || 0, ry, 0, 'YXZ'); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); dummy.rotation.order = 'XYZ'; g.applyMatrix4(dummy.matrix);
    this.P.push(...g.attributes.position.array); this.N.push(...g.attributes.normal.array); this.U.push(...g.attributes.uv.array);
  }
  flush() {
    if (!this.P.length) return; const g = rawGeo(this.P, this.N); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.U, 2));
    const m = new THREE.Mesh(g, plateMat); m.receiveShadow = true; world.add(m); if (!SIGNS.includes(plateMat)) SIGNS.push(plateMat);
  }
}
/* 立桿標誌。F 是桿子的座標系（地面在 y=0），牌面朝 ry；faces 由上往下 */
function signPost(list, plates, p, ry, faces, h) {
  const F = grp(list, p[0], p[1], p[2], ry), top = h || 2.7;
  F(as(SK.iron, lathe([[0.075, 0], [0.075, 0.05], [0.034, 0.08], [0.034, top], [0.02, top + 0.03], [0, top + 0.035]], 12)), 0x8b9094);
  let y = top - 0.36;
  for (const [i, w, ht] of faces) {
    const H = ht || w || 0.62, W = w || 0.62; plates.add(plateGeo(i, W, H), p[0] + Math.sin(ry) * 0.052, p[1] + y, p[2] + Math.cos(ry) * 0.052, ry);
    for (const s of [-1, 1]) F(as(SK.iron, Bx(0.1, 0.03, 0.03)), 0x6b7074, 0, y + s * H * 0.22, 0.032); y -= H / 2 + 0.36;
  }
}

/* ---------- 紅綠燈 ---------- */
const lampOf = c => keep(new STD({ color: new THREE.Color(c).multiplyScalar(0.22), emissive: c, emissiveIntensity: 0, roughness: 0.25 }));
const TRAFFIC = { red: lampOf(0xff2414), amber: lampOf(0xffa010), green: lampOf(0x18f090) };
/* 行人號誌：上面倒數秒數，下面是站立的紅人或走路的綠人 */
const walkCanvas = document.createElement('canvas'); walkCanvas.width = 64; walkCanvas.height = 128;
const walkTex = new THREE.CanvasTexture(walkCanvas), walkFace = keep(new THREE.MeshBasicMaterial({ map: walkTex }));
function drawWalkSignal(go, left, step) {
  const g = walkCanvas.getContext('2d'); g.fillStyle = '#0b0d0d'; g.fillRect(0, 0, 64, 128); g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = go ? '#38f59a' : '#ff4a34'; g.font = 'bold 44px Consolas,monospace'; g.fillText(String(Math.max(0, Math.ceil(left))), 32, 34); g.strokeStyle = g.fillStyle;
  if (go) { if (step >= 0) drawWalker(g, 32, 98, 0.62, [1, 0.45, -0.35, 0.45][step % 4]); } else { drawWalker(g, 32, 98, 0.62, 0.12); }
  walkTex.needsUpdate = true;
}
/* 燈箱：n 顆燈由上到下（或由左到右），附遮陽罩 */
function signalHead(F, X, Y, Z, ry, lie) {
  const G = turned(F, X, Y, Z, ry), q = lie ? (a => [a, 0]) : (a => [0, -a]);
  G(as(SK.paint, RB(lie ? 1.12 : 0.40, lie ? 0.40 : 1.12, 0.2, 0.05)), 0x2b3230, 0, 0, 0); G(as(SK.paint, RB(lie ? 1.32 : 0.60, lie ? 0.60 : 1.32, 0.025, 0.01)), 0x16191a, 0, 0, -0.03);
  for (const a of [-0.35, 0, 0.35]) { const [x, y] = q(a); G(as(SK.paint, Cy(0.155, 0.155, 0.2, 18, true, Math.PI * 0.42, Math.PI * 1.16).rotateX(Math.PI / 2)), 0x16191a, x, y, 0.19); G(as(SK.paint, new THREE.TorusGeometry(0.15, 0.014, 6, 24)), 0x101213, x, y, 0.1); }
}
/* 一組路口號誌：懸臂紅綠燈＋行人號誌。p 是桿子位置，ry 是燈面朝向，reach 是懸臂伸出的長度（沿 armRy） */
function trafficPole(list, lit, p, ry, armRy, reach, pedRy) {
  const F = grp(list, p[0], p[1], p[2], 0), ir = 0x4b5653, up = 5.5, ax = Math.sin(armRy), az = Math.cos(armRy);
  F(as(SK.iron, lathe([[0.2, 0], [0.2, 0.08], [0.13, 0.16], [0.115, 0.5], [0.095, 3], [0.08, up + 0.25], [0.05, up + 0.32], [0, up + 0.33]], 16)), ir);
  F(as(SK.iron, tube([[0, up - 0.55, 0], [ax * 0.5, up - 0.12, az * 0.5], [ax * 1.4, up, az * 1.4], [ax * reach, up + 0.03, az * reach]], 0.052, 10)), ir);
  F(as(SK.iron, RB(0.32, 0.46, 0.24, 0.03)), 0x6d7672, 0, 1.25, 0, 0, ry, 0);
  const heads = [...[0.62, 3.9].map(k => [ax * (reach - k), up - 0.06, az * (reach - k), true]), [0, 3.3, 0, false]];
  for (const [X, Y, Z, lie] of heads) {
    const nx = Math.sin(ry) * 0.17, nz = Math.cos(ry) * 0.17; signalHead(F, X + nx, Y, Z + nz, ry, lie);
    [-0.35, 0, 0.35].forEach((a, i) => { const g = Sp(0.135, 16, 10).scale(1, 1, 0.35), u = lie ? a : 0, v = lie ? 0 : -a; g.rotateY(ry).translate(p[0] + X + nx + Math.sin(ry) * 0.1 + Math.cos(ry) * u, p[1] + Y + v, p[2] + Z + nz + Math.cos(ry) * 0.1 - Math.sin(ry) * u); lit[i].push([g, 0]); });
  }
  const G = turned(F, Math.sin(pedRy) * 0.2, 2.55, Math.cos(pedRy) * 0.2, pedRy); G(as(SK.paint, RB(0.36, 0.68, 0.16, 0.03)), 0x2b3230); G(as(SK.paint, RB(0.4, 0.03, 0.2, 0.01)), 0x16191a, 0, 0.35, 0.09);
  const g = new THREE.PlaneGeometry(0.29, 0.58).rotateY(pedRy).translate(p[0] + Math.sin(pedRy) * 0.283, p[1] + 2.55, p[2] + Math.cos(pedRy) * 0.283); lit[3].push(g);
  /* 按鈕盒 */
  const B = turned(F, Math.sin(pedRy) * 0.12, 1.12, Math.cos(pedRy) * 0.12, pedRy); B(as(SK.paint, RB(0.11, 0.2, 0.07, 0.015)), 0xb98f2c); B(as(SK.paint, CyZ(0.026, 0.026, 0.03, 12)), 0x9c2f24, 0, 0.02, 0.04);
}

/* ---------- 街上的小東西，大量複製 ---------- */
const PROPS = (() => {
  const make = (f, dy) => { const l = [], A = grp(l, 0, dy || 0, 0, 0), S = (k, g, c, ...a) => A(as(k, g), c, ...a); f(S, A, l); const g = mergeGeos(l); g.userData.keep = true; return g; };
  const I = SK.iron, P = SK.paint, W = SK.wood, L = SK.leaf, white = 0xffffff;
  const bike = make((S) => {
    for (const x of [-0.53, 0.53]) { S(I, new THREE.TorusGeometry(0.33, 0.018, 8, 32), 0x1c1c1c, x, 0.35, 0); S(I, new THREE.TorusGeometry(0.305, 0.008, 6, 32), 0xb9bcbc, x, 0.35, 0); for (let i = 0; i < 9; i++) S(I, Bx(0.004, 0.6, 0.004), 0xb9bcbc, x, 0.35, 0, 0, 0, i * 0.349); S(I, CyZ(0.026, 0.026, 0.09, 10), 0xb9bcbc, x, 0.35, 0); S(P, new THREE.TorusGeometry(0.365, 0.02, 4, 20, 2.0).rotateZ(x < 0 ? 1.1 : 0.5).scale(1, 1, 1.6), white, x, 0.35, 0); }
    const T = (a, b, r) => S(P, limb(a, b, r || 0.017, r || 0.017, 8), white); T([-0.53, 0.35, 0.05], [-0.08, 0.32, 0.02]); T([-0.53, 0.35, -0.05], [-0.2, 0.78, 0]); T([-0.08, 0.32, 0], [-0.24, 0.88, 0]); T([-0.08, 0.32, 0], [0.4, 0.78, 0], 0.02); T([-0.18, 0.72, 0], [0.4, 0.84, 0], 0.017); T([0.36, 0.95, 0], [0.42, 0.72, 0], 0.021); T([0.42, 0.72, 0], [0.53, 0.35, 0.04]); T([0.42, 0.72, 0], [0.53, 0.35, -0.04]);
    S(P, RB(0.25, 0.06, 0.15, 0.025), 0x3a2416, -0.26, 0.92, 0); S(I, tube([[0.24, 1.0, 0.27], [0.36, 1.03, 0.22], [0.37, 1.0, 0], [0.36, 1.03, -0.22], [0.24, 1.0, -0.27]], 0.011, 6), 0xb9bcbc); S(I, CyZ(0.085, 0.085, 0.012, 20), 0xa0a4a4, -0.08, 0.32, 0.04); S(I, limb([-0.08, 0.32, 0.05], [0.02, 0.19, 0.06], 0.009), 0xa0a4a4); S(P, RB(0.09, 0.02, 0.07, 0.006), 0x1c1c1c, 0.02, 0.185, 0.1);
    for (let i = 0; i < 6; i++) { S(W, Bx(0.3, 0.012, 0.012), 0x9c7850, 0.62, 0.84 + i * 0.032, 0.14); S(W, Bx(0.3, 0.012, 0.012), 0x9c7850, 0.62, 0.84 + i * 0.032, -0.14); S(W, Bx(0.012, 0.012, 0.28), 0x9c7850, 0.77, 0.84 + i * 0.032, 0); } S(W, Bx(0.3, 0.012, 0.28), 0x7a5a3a, 0.62, 0.83, 0); S(I, limb([-0.1, 0.32, -0.05], [-0.2, 0.01, -0.16], 0.008), 0xa0a4a4);
  });
  const pot = tone => make((S, A) => { S(SK.plaster, lathe([[0, 0], [0.15, 0], [0.16, 0.03], [0.205, 0.3], [0.225, 0.31], [0.225, 0.36], [0.19, 0.36], [0.185, 0.31], [0, 0.3]], 20), 0xa8603f); const r = mulberry32(tone[0]); blooms(A, 0, 0.36, 0, 0.42, 0.42, r, tone, 52); });
  const planter = make((S, A) => { S(W, RB(1.5, 0.42, 0.46, 0.02), 0x6b4a32, 0, 0.25, 0); for (const y of [0.13, 0.27, 0.4]) S(W, Bx(1.52, 0.012, 0.48), 0x3a281a, 0, y, 0); for (const x of [-0.7, 0.7]) S(W, RB(0.09, 0.5, 0.5, 0.015), 0x5a3d28, x, 0.25, 0); S(L, Bx(1.38, 0.06, 0.36), 0x3a2c20, 0, 0.46, 0); blooms(A, 0, 0.5, 0, 1.36, 0.36, mulberry32(77), [0xc93f56, 0xf0e2d0, 0xd9a63a, 0x8a6bb0], 120); });
  const cafe = make((S) => { /* 圓桌、兩張椅子與陽傘；傘面顏色由外面決定 */
    S(I, lathe([[0.2, 0], [0.2, 0.02], [0.04, 0.05], [0.025, 0.1], [0.025, 0.7], [0.3, 0.72], [0.34, 0.73], [0.34, 0.755], [0, 0.755]], 24), 0x3a4442); S(P, lathe([[0, 0], [0.028, 0], [0.034, 0.05], [0.03, 0.05], [0.026, 0.008]], 12), 0xe9e4d8, 0.12, 0.757, 0.1); S(P, lathe([[0, 0], [0.028, 0], [0.034, 0.05], [0.03, 0.05], [0.026, 0.008]], 12), 0xe9e4d8, -0.14, 0.757, -0.08); S(P, lathe([[0, 0], [0.1, 0.006], [0.105, 0.012], [0, 0.008]], 18), 0xe9e4d8, -0.02, 0.757, -0.18); S(P, lathe([[0, 0], [0.035, 0], [0.03, 0.09], [0.012, 0.12], [0.012, 0.16], [0, 0.16]], 12), 0x3f6b4a, 0.02, 0.757, 0.02);
    for (const s of [-1, 1]) { for (const x of [-0.17, 0.17]) { S(I, limb([x, 0, s * 0.62], [x, 0.45, s * 0.62], 0.011), 0x3a4442); S(I, limb([x, 0, s * 0.98], [x, 0.86, s * 1.02], 0.011), 0x3a4442); } S(W, RB(0.4, 0.03, 0.4, 0.012), 0x8a5a36, 0, 0.46, s * 0.8); for (const y of [0.6, 0.71, 0.82]) S(W, RB(0.36, 0.055, 0.018, 0.006), 0x8a5a36, 0, y, s * 1.005); }
    S(W, Cy(0.022, 0.022, 2.35, 10), 0x7a5636, 0, 1.18, 0);
    const P0 = [], N0 = [], n = 8, R = 1.35; for (let i = 0; i < n; i++) { const a = i / n * 6.283, b = (i + 1) / n * 6.283, m = (a + b) / 2, t = [0, 2.42, 0], p = [Math.cos(a) * R, 1.98, Math.sin(a) * R], q = [Math.cos(b) * R, 1.98, Math.sin(b) * R], e = [Math.cos(m) * R * 0.97, 1.95, Math.sin(m) * R * 0.97]; for (const [A0, B0, C0] of [[t, e, p], [t, q, e]]) { P0.push(...A0, ...B0, ...C0, ...A0, ...C0, ...B0); for (let k = 0; k < 6; k++) N0.push(Math.cos(m) * 0.3, k < 3 ? 0.95 : -0.95, Math.sin(m) * 0.3); }
      for (const [u, v] of [[p, e], [e, q]]) { const d = [u[0], u[1] - 0.13, u[2]], f = [v[0], v[1] - 0.13, v[2]]; for (const w of [u, d, f, u, f, v, u, f, d, u, v, f]) P0.push(...w); for (let k = 0; k < 12; k++) N0.push(Math.cos(m) * (k < 6 ? 1 : -1), 0, Math.sin(m) * (k < 6 ? 1 : -1)); } }
    S(P, rawGeo(P0, N0), white);
  });
  const bin = make((S) => { S(P, lathe([[0, 0], [0.22, 0], [0.235, 0.03], [0.235, 0.74], [0.255, 0.76], [0.255, 0.8], [0.21, 0.9], [0.1, 0.96], [0, 0.97]], 24), white); S(P, Bx(0.3, 0.11, 0.05), 0x14110f, 0, 0.83, 0.215, -0.5); for (const y of [0.12, 0.62]) S(I, new THREE.TorusGeometry(0.238, 0.01, 6, 28).rotateX(Math.PI / 2), 0xb98f3c, 0, y, 0); });
  const bollard = make((S) => { S(I, lathe([[0.12, 0], [0.12, 0.08], [0.085, 0.13], [0.07, 0.7], [0.095, 0.73], [0.095, 0.79], [0.06, 0.83], [0.075, 0.9], [0.05, 0.97], [0, 0.985]], 16), 0x24332d); S(P, lathe([[0.074, 0.5], [0.08, 0.51], [0.078, 0.6], [0.071, 0.61]], 16), 0xe6e0cc); });
  const postbox = make((S) => { S(P, lathe([[0, 0], [0.26, 0], [0.26, 0.12], [0.23, 0.15], [0.225, 1.2], [0.26, 1.23], [0.27, 1.3], [0.24, 1.36], [0.12, 1.44], [0, 1.46]], 28), 0xa82a20); S(P, Bx(0.24, 0.035, 0.04), 0x120c0a, 0, 1.08, 0.215); S(P, RB(0.28, 0.06, 0.05, 0.015), 0x8c2219, 0, 1.125, 0.22); S(P, RB(0.2, 0.26, 0.02, 0.006), 0xe9e2cc, 0, 0.84, 0.218); S(P, lathe([[0.262, 0], [0.266, 0.01], [0.266, 0.1], [0.262, 0.12]], 28), 0x1a1614); });
  const booth = make((S) => { const r = 0x9c2a20, w = 0.86; S(P, RB(w + 0.08, 0.16, w + 0.08, 0.02), 0x3a3a38, 0, 0.08, 0); for (const x of [-1, 1]) for (const z of [-1, 1]) S(P, RB(0.09, 2.2, 0.09, 0.012), r, x * (w / 2 - 0.045), 1.26, z * (w / 2 - 0.045)); S(P, RB(w + 0.02, 0.26, w + 0.02, 0.02), r, 0, 2.3, 0); S(P, RB(w - 0.1, 0.1, w - 0.1, 0.04), r, 0, 2.48, 0); S(P, RB(w - 0.02, 0.4, w - 0.02, 0.01), r, 0, 0.34, 0);
    for (let k = 0; k < 4; k++) { const T = turned((g, c, ...a) => S(P, g, c, ...a), Math.sin(k * Math.PI / 2) * (w / 2 - 0.03), 0, Math.cos(k * Math.PI / 2) * (w / 2 - 0.03), k * Math.PI / 2); T(Bx(0.5, 0.13, 0.012), 0xe9e2cc, 0, 2.31, 0.045); for (const x of [-0.13, 0.13]) T(Bx(0.02, 1.62, 0.03), r, x, 1.35, 0); for (let i = 0; i < 7; i++) T(Bx(0.7, 0.02, 0.03), r, 0, 0.62 + i * 0.235, 0); }
    S(P, RB(0.3, 0.5, 0.16, 0.02), 0x1d2022, 0, 1.4, -0.28); S(P, RB(0.06, 0.24, 0.07, 0.02), 0x111111, -0.12, 1.45, -0.17); S(P, RB(0.5, 0.03, 0.2, 0.01), 0x6b6b66, 0, 1.08, -0.26); });
  const hydrant = make((S) => { S(P, lathe([[0.15, 0], [0.15, 0.05], [0.1, 0.07], [0.1, 0.5], [0.13, 0.52], [0.13, 0.56], [0.1, 0.58], [0.08, 0.68], [0.03, 0.72], [0.03, 0.77], [0, 0.77]], 18), 0xb23a24); for (const s of [-1, 1]) S(P, CyX(0.055, 0.055, 0.12, 12), 0xb23a24, s * 0.13, 0.4, 0); S(P, CyZ(0.075, 0.075, 0.12, 14), 0xb23a24, 0, 0.37, 0.12); S(P, CyZ(0.05, 0.05, 0.03, 6), 0xd9c9a0, 0, 0.37, 0.19); });
  const cabinet = make((S) => { S(P, RB(1.1, 1.15, 0.42, 0.03), 0x6f7d72, 0, 0.67, 0); S(P, RB(1.18, 0.06, 0.5, 0.02), 0x5d6a60, 0, 1.27, 0); S(SK.stone, RB(1.2, 0.14, 0.5, 0.02), 0x8d877c, 0, 0.05, 0); for (const x of [-0.27, 0.27]) { S(P, RB(0.5, 0.98, 0.02, 0.006), 0x78877b, x, 0.68, 0.212); for (let i = 0; i < 5; i++) S(P, Bx(0.36, 0.014, 0.02), 0x3f4a43, x, 0.92 + i * 0.04, 0.222); S(I, Bx(0.02, 0.12, 0.03), 0x2a2a2a, x > 0 ? 0.06 : -0.06, 0.66, 0.225); } });
  const manhole = make((S) => { S(I, lathe([[0, 0.004], [0.30, 0.004], [0.30, 0.012], [0.33, 0.012], [0.35, 0]], 32), 0x3a3d3e); for (let r = 0.07; r < 0.3; r += 0.06) S(I, new THREE.TorusGeometry(r, 0.009, 4, 28).rotateX(Math.PI / 2), 0x4a4e50, 0, 0.006, 0); for (let i = 0; i < 8; i++) S(I, Bx(0.27, 0.012, 0.014), 0x4a4e50, Math.cos(i * 0.785) * 0.15, 0.006, Math.sin(i * 0.785) * 0.15, 0, -i * 0.785, 0); });
  const drain = make((S) => { S(I, Bx(0.62, 0.016, 0.36), 0x17191a, 0, 0, 0); for (let i = 0; i < 9; i++) S(I, Bx(0.022, 0.02, 0.34), 0x4d5254, -0.27 + i * 0.0675, 0.008, 0); for (const s of [-1, 1]) { S(I, Bx(0.66, 0.022, 0.03), 0x4d5254, 0, 0.008, s * 0.17); S(I, Bx(0.03, 0.022, 0.36), 0x4d5254, s * 0.315, 0.008, 0); } });
  const picket = make((S) => { for (let i = 0; i < 12; i++) { const x = -0.92 + i * 0.167; S(P, plate([[-0.04, 0.05], [0.04, 0.05], [0.04, 0.8], [0, 0.88], [-0.04, 0.8]], [], 0.02), white, x, 0, 0); } for (const y of [0.24, 0.64]) S(P, Bx(2, 0.06, 0.03), white, 0, y, -0.026); S(P, RB(0.09, 1.0, 0.09, 0.012), white, -1, 0.48, -0.02); });
  const picketFar = make((S) => { for (let i = 0; i < 12; i++) { const x = -0.92 + i * 0.167; for (const s of [-1, 1]) S(P, rawGeo([[-0.04, 0.05], [0.04, 0.05], [0.04, 0.8], [-0.04, 0.05], [0.04, 0.8], [-0.04, 0.8]].flatMap(([u, v]) => [x + u * s, v, 0.009 * s])), white); } for (const y of [0.24, 0.64]) S(P, new THREE.BoxGeometry(2, 0.05, 0.028), white, 0, y, -0.026); });
  const board = make((S) => { for (let i = 0; i < 13; i++) { const x = -0.923 + i * 0.1538, h = 1.62 + 0.02 * Math.sin(i * 5.1); S(W, plate([[-0.072, 0.05], [0.072, 0.05], [0.072, h - 0.05], [0.04, h], [-0.04, h], [-0.072, h - 0.05]], [], 0.022), white, x, 0, 0); } for (const y of [0.32, 1.32]) S(W, RB(2, 0.09, 0.045, 0.01), white, 0, y, -0.034); S(W, RB(0.11, 1.78, 0.11, 0.015), white, -1, 0.88, -0.03); S(W, RB(0.15, 0.03, 0.15, 0.008), white, -1, 1.78, -0.03); });
  const boardFar = make((S) => { S(W, new THREE.BoxGeometry(2, 1.54, 0.016), white, 0, 0.82, 0); S(W, new THREE.BoxGeometry(0.1, 1.74, 0.1), white, -1, 0.87, -0.03); });
  const rail = make((S) => { const r = mulberry32(31); S(W, limb([-1, -0.2, 0], [-1, 1.24, 0], 0.075, 0.062, 7), 0x7a6248); for (const y of [0.38, 0.74, 1.08]) S(W, limb([-1.12, y + (r() - 0.5) * 0.06, 0.05], [1.12, y + (r() - 0.5) * 0.06, 0.05], 0.052, 0.044, 6), 0x8f7656); });
  const gate = make((S) => { for (const x of [-0.6, 0.6]) { S(W, RB(0.11, 1.2, 0.11, 0.012), white, x, 0.58, 0); S(P, lathe([[0.075, 0], [0.075, 0.03], [0.03, 0.05], [0.055, 0.1], [0, 0.15]], 10), white, x, 1.18, 0); } for (let i = 0; i < 6; i++) S(W, plate([[-0.04, 0.1], [0.04, 0.1], [0.04, 0.88 - Math.abs(i - 2.5) * 0.04], [-0.04, 0.88 - Math.abs(i - 2.5) * 0.04]], [], 0.02), white, -0.43 + i * 0.172, 0, 0.02); for (const y of [0.26, 0.7]) S(W, Bx(1.06, 0.07, 0.03), white, 0, y, -0.005); S(W, limb([-0.48, 0.26, -0.01], [0.48, 0.7, -0.01], 0.022), white); S(I, Bx(0.05, 0.1, 0.05), 0x2a2a2a, 0.46, 0.72, 0.04); });
  /* 後院的東西：柴堆、露臺的磚、曬太陽的躺椅、烤肉架 */
  const logs = make((S) => { const r = mulberry32(19); for (let j = 0; j < 5; j++) for (let i = 0; i < 9 - (j % 2); i++) { const x = -0.8 + i * 0.2 + (j % 2) * 0.1, y = 0.17 + j * 0.175, R = 0.085 + r() * 0.012; S(W, CyZ(R, R, 0.5, 9), 0x6b5238, x, y, 0); for (const s of [-1, 1]) S(W, CyZ(R * 0.86, R * 0.86, 0.012, 9), 0xc09a68, x, y, s * 0.252); } for (const s of [-1, 1]) { S(W, RB(0.07, 1.25, 0.07, 0.01), 0x5a4632, s * 0.98, 0.6, 0.2); S(W, RB(0.07, 1.15, 0.07, 0.01), 0x5a4632, s * 0.98, 0.55, -0.2); } S(SK.board, Bx(2.3, 0.04, 0.8), 0x6b5a48, 0, 1.24, 0, 0.1); });
  const patio = make((S) => { const r = mulberry32(23); for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) S(SK.flag, RB(0.57, 0.1, 0.57, 0.015), [0xa59c8b, 0xb1a796, 0x9a9180][Math.floor(r() * 3)], -1.5 + i * 0.6, 0.02 + r() * 0.012, -0.9 + j * 0.6); });
  const lounger = make((S) => { for (const s of [-1, 1]) { S(W, RB(0.05, 0.05, 1.25, 0.01), 0x8a6040, s * 0.3, 0.34, 0.25); for (const z of [-0.3, 0.8]) S(W, RB(0.05, 0.34, 0.05, 0.01), 0x8a6040, s * 0.3, 0.17, z); S(W, limb([s * 0.3, 0.34, -0.34], [s * 0.3, 0.86, -0.86], 0.026), 0x8a6040); } S(P, RB(0.58, 0.07, 1.2, 0.03), 0xd9cfb8, 0, 0.4, 0.27); S(P, RB(0.58, 0.07, 0.78, 0.03), 0xd9cfb8, 0, 0.67, -0.58, 0.78); });
  const grill = make((S) => { S(I, lathe([[0, 0.62], [0.2, 0.66], [0.29, 0.8], [0.3, 0.88], [0.27, 1.02], [0.14, 1.13], [0, 1.15]], 20), 0x1f2224); for (let i = 0; i < 3; i++) { const a = i * 2.094; S(I, limb([Math.sin(a) * 0.14, 0.7, Math.cos(a) * 0.14], [Math.sin(a) * 0.32, 0, Math.cos(a) * 0.32], 0.014), 0x8d9294); } S(I, new THREE.TorusGeometry(0.3, 0.012, 6, 24).rotateX(Math.PI / 2), 0x8d9294, 0, 0.88, 0); S(W, Bx(0.16, 0.03, 0.03), 0x6b4a32, 0, 1.17, 0); });
  const hedge = make((S) => { const r = mulberry32(5), p = [[], [], []]; S(L, RB(1.86, 0.74, 0.42, 0.12), 0x2c4a22, 0, 0.42, 0); for (let i = 0; i < 1150; i++) { const f = r(), end = f > 0.93, x = end ? (r() < 0.5 ? -0.98 : 0.98) : (r() - 0.5) * 2.0, s = r() < 0.5 ? -1 : 1, y = f < 0.3 ? 0.86 : 0.06 + r() * 0.8, z = f < 0.3 || end ? (r() - 0.5) * 0.54 : s * 0.265, u = 0.05 + r() * 0.035, a = r() * 6.28, o = [x, y, z + (r() - 0.5) * 0.05], t = p[Math.floor(r() * 3)]; const e = [Math.cos(a) * u, Math.sin(a) * u * 0.8 + 0.02, (f < 0.3 ? Math.sin(a * 2) : s * 0.6) * u]; const w = [-e[1] * 0.45, e[0] * 0.45, 0.01]; for (const v of [[0, 0, 0], [e[0] * 0.5 + w[0], e[1] * 0.5 + w[1], e[2] * 0.5], e, [0, 0, 0], e, [e[0] * 0.5 - w[0], e[1] * 0.5 - w[1], e[2] * 0.5]]) t.push(o[0] + v[0], o[1] + v[1], o[2] + v[2]); } p.forEach((t, i) => { const back = []; for (let k = 0; k < t.length; k += 9) back.push(...t.slice(k, k + 3), ...t.slice(k + 6, k + 9), ...t.slice(k + 3, k + 6)); const N = []; for (let k = 0; k < (t.length + back.length) / 3; k++) N.push(0, 0.9, (t[k * 3 + 2] || 0) > 0 ? 0.4 : -0.4); S(L, rawGeo(t.concat(back), N), [0x2f5126, 0x3a6130, 0x466f36][i]); }); });
  const hedgeFar = make((S) => { S(L, RB(1.98, 0.84, 0.53, 0.14), 0x35582b, 0, 0.44, 0); });
  const veg = kind => make((S, A) => { S(L, RB(1.1, 0.16, 2.2, 0.05), 0x4a3626, 0, 0.05, 0); for (const s of [-1, 1]) { S(W, RB(0.05, 0.18, 2.3, 0.01), 0x7a5a3c, s * 0.58, 0.08, 0); S(W, RB(1.2, 0.18, 0.05, 0.01), 0x7a5a3c, 0, 0.08, s * 1.13); } const r = mulberry32(kind + 11);
    for (let j = 0; j < 7; j++) for (const x of [-0.28, 0.28]) { const z = -0.9 + j * 0.3, h = [0.22, 0.55, 0.3][kind], P0 = []; for (let i = 0; i < 9; i++) { const a = i * 2.4, l = 0.12 + r() * 0.05, y = 0.13 + (kind === 1 ? i / 9 * h : 0.02), t = [x + Math.cos(a) * l, y + (kind ? 0.08 : 0.1), z + Math.sin(a) * l], m = [x + Math.cos(a) * l * 0.55, y + 0.09, z + Math.sin(a) * l * 0.55], w = 0.045; const p = [m[0] - Math.sin(a) * w, m[1], m[2] + Math.cos(a) * w], q = [m[0] + Math.sin(a) * w, m[1], m[2] - Math.cos(a) * w], o = [x, y, z]; for (const v of [o, p, t, o, t, q, o, t, p, o, q, t]) P0.push(...v); } S(L, rawGeo(P0, [].concat(...Array(P0.length / 3).fill([0, 1, 0]))), [0x6f9a4a, 0x4a7436, 0x557f3a][kind]); if (kind === 0) S(L, Ic(0.075, 1), 0x9dbb6a, x, 0.2, z); if (kind === 1) { S(W, Bx(0.02, 0.8, 0.02), 0x9c7850, x, 0.42, z); for (let i = 0; i < 4; i++) S(P, Ic(0.035, 1), i % 2 ? 0xb8321f : 0xc9772a, x + Math.cos(i * 1.9) * 0.08, 0.28 + i * 0.1, z + Math.sin(i * 1.9) * 0.08); } if (kind === 2) S(P, Ic(0.09, 1), 0xc9772a, x + 0.12, 0.17, z + 0.05); } });
  const shed = make((S, A) => { S(SK.board, Bx(2.2, 1.95, 1.7), 0x7d6a52, 0, 1.0, 0); const R = 1.12; roofOn((g, c, ...a) => A(g, c, ...a), 'x', R, 2.6, 0.62, 0x5a4a40, 0, 1.97, 0, 0x7d6a52, 0.2); S(P, Bx(0.8, 1.7, 0.06), 0x4a5a48, -0.4, 0.92, 0.87); for (const y of [0.35, 1.4]) S(P, Bx(0.76, 0.09, 0.03), 0x3a4838, -0.4, y, 0.91); S(I, Bx(0.03, 0.14, 0.04), 0x2a2a2a, -0.1, 0.95, 0.92); S(P, Bx(0.6, 0.5, 0.05), 0xd9d1bf, 0.6, 1.25, 0.86); S(P, Bx(0.5, 0.4, 0.03), 0x26323e, 0.6, 1.25, 0.885); });
  const laundry = make((S) => { for (const s of [-1, 1]) { S(W, Cy(0.035, 0.04, 2.0, 8), 0x7a5636, s * 1.9, 1.0, 0); S(W, Bx(0.05, 0.05, 0.7), 0x7a5636, s * 1.9, 1.92, 0); } for (const z of [-0.28, 0.28]) S(I, Bx(3.8, 0.008, 0.008), 0xd9d4c4, 0, 1.9, z); const cl = [[0.7, 0.8, 0xd9dde0], [0.42, 0.52, 0x5b7a9a], [0.5, 0.62, 0xc98a7a], [0.32, 0.44, 0xe6dfc8], [0.55, 0.9, 0xb9c4ae]], r = mulberry32(8); for (const z of [-0.28, 0.28]) { let x = -1.7; for (let i = 0; i < 5; i++) { const [w, h, c] = cl[Math.floor(r() * 5)]; if (x + w > 1.75) break; const g = new THREE.PlaneGeometry(w, h, 5, 3), p = g.attributes.position; for (let k = 0; k < p.count; k++) p.setZ(k, Math.sin(p.getX(k) * 14 + i) * 0.03 * (0.5 - p.getY(k) / h)); g.computeVertexNormals(); const b = g.clone(); b.scale(-1, 1, 1); b.index.array.reverse(); b.scale(-1, 1, 1); b.computeVertexNormals(); S(L, g, c, x + w / 2, 1.89 - h / 2, z); S(L, b, c, x + w / 2, 1.89 - h / 2, z); x += w + 0.12; } } });
  const swing = make((S) => { for (const s of [-1, 1]) { S(W, limb([s * 1.3, 0, 0.75], [s * 1.2, 2.2, 0], 0.045), 0x8a5a36); S(W, limb([s * 1.3, 0, -0.75], [s * 1.2, 2.2, 0], 0.045), 0x8a5a36); } S(W, limb([-1.3, 2.2, 0], [1.3, 2.2, 0], 0.045), 0x8a5a36); for (const x of [-0.45, 0.45]) { for (const q of [-0.2, 0.2]) S(I, Bx(0.012, 1.7, 0.012), 0xb9b09a, x + q, 1.35, 0); S(P, RB(0.46, 0.035, 0.2, 0.01), x < 0 ? 0xb23a2c : 0x31506e, x, 0.5, 0); } });
  const advert = make((S) => { S(SK.stone, lathe([[0, 0], [0.7, 0], [0.7, 0.22], [0.62, 0.3], [0.62, 0.32]], 28), 0x9a948a); S(P, Cy(0.58, 0.58, 2.3, 28), 0xd9d0ba, 0, 1.45, 0); S(P, lathe([[0.58, 0], [0.72, 0.03], [0.74, 0.12], [0.6, 0.2], [0.5, 0.42], [0.25, 0.62], [0.06, 0.7], [0.04, 0.9], [0, 0.95]], 28), 0x2f4f3f, 0, 2.58, 0); const art = [[0xc8573a, 0xe9b872], [0x3f7f86, 0xe6dcc4], [0x7c9a5a, 0xf0e2b8], [0x4a3a58, 0xd9a63a], [0xa23b30, 0xf4ead0], [0x31506e, 0xc9d4d0]]; art.forEach(([a, b], i) => { for (const [y, w, h, c, d] of [[1.55, 0.82, 1.2, a, 0], [1.75, 0.6, 0.5, b, 0.006], [1.2, 0.62, 0.09, b, 0.006], [1.06, 0.42, 0.05, b, 0.006]]) { const g = Cy(0.584 + d, 0.584 + d, h, 5, true, i * 1.047, w); S(P, g, c, 0, y + (i % 2) * 0.12, 0); } }); });
  return { bike, potA: pot([0xc93f56, 0xf0e2d0]), potB: pot([0xd9a63a, 0x8a6bb0]), planter, cafe, bin, bollard, postbox, booth, hydrant, cabinet, manhole, drain, picket, picketFar, board, boardFar, rail, gate, logs, patio, lounger, grill, hedge, hedgeFar, veg0: veg(0), veg1: veg(1), veg2: veg(2), shed, laundry, swing, advert };
})();
const PROP_NEAR = /^(bike|pot.|veg.|bin|hydrant|drain|manhole|gate|logs|patio|lounger|grill)$/, PROP_BOTH = /^(picket|board)$/;
/* 把小東西收集起來一次畫；put(名稱, 位置, 轉向, 大小, 顏色) */
class PropBag {
  constructor() { this.m = {}; }
  put(k, p, ry, s, col) { dummy.position.set(p[0], p[1], p[2]); dummy.rotation.set(0, ry || 0, 0); dummy.scale.setScalar(s || 1); dummy.updateMatrix(); (this.m[k] = this.m[k] || []).push([dummy.matrix.clone(), col === undefined ? 0xffffff : col]); }
  /* 從 p 到 q 的一排圍籬。每片 2 公尺，長度跟著縮放，順著地面傾斜 */
  span(k, p, q, col) {
    const n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[2] - p[2]) / 2)), on = t => { const x = lerp(p[0], q[0], t), z = lerp(p[2], q[2], t); return [x, Math.max(terrainH(x, z), groundY(x, z)), z]; };
    for (let i = 0; i < n; i++) { const a = on(i / n), b = on((i + 1) / n), l = Math.hypot(b[0] - a[0], b[2] - a[2]); if (l < 0.05) continue; dummy.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 0.02, (a[2] + b[2]) / 2); dummy.rotation.set(0, Math.atan2(a[2] - b[2], b[0] - a[0]), Math.atan2(b[1] - a[1], l), 'YXZ'); dummy.scale.set(l / 2, 1, 1); dummy.updateMatrix(); dummy.rotation.order = 'XYZ'; (this.m[k] = this.m[k] || []).push([dummy.matrix.clone(), col === undefined ? 0xffffff : col]); }
  }
  /* 小東西拉遠就不畫，樹籬換成簡單模型。far 是其他東西的距離，不給就一直畫 */
  flush(far) {
    for (const k in this.m) {
      if (PROP_BOTH.test(k)) { const near = []; flushIM(this.m[k], PROPS[k + 'Far'], vcMat, true, null, 170); flushIM(this.m[k], PROPS[k], vcMat, false, null, 45, near); for (const m of near) { const b = m.geometry.boundingSphere; TOWN_LOD.push([b.center, m, 36 + b.radius]); } continue; }
      const low = PROPS[k + 'Far'], made = [], plain = [], cell = k === 'lamp' ? 90 : low ? 45 : 130, lim = k === 'lamp' ? 26 : low ? 34 : PROP_NEAR.test(k) ? 80 : far; flushIM(this.m[k], PROPS[k], vcMat, true, null, cell, made); if (low) flushIM(this.m[k], low, vcMat, true, null, cell, plain);
      if (lim) made.forEach((m, i) => { const b = m.geometry.boundingSphere; TOWN_LOD.push([b.center, m, lim + b.radius, plain[i]]); });
    }
  }
}

/* 公車亭 */
function busShelter(list, plates, p, ry) {
  const F = grp(list, p[0], p[1], p[2], ry), g = 0x2f4f3f;
  for (const x of [-1.5, 1.5]) for (const z of [-0.6, 0.35]) F(as(SK.iron, RB(0.07, 2.35, 0.07, 0.012)), g, x, 1.17, z);
  F(as(SK.paint, RB(3.4, 0.07, 1.5, 0.02)), g, 0, 2.42, -0.05, 0.06); F(as(SK.match, Bx(3.2, 0.03, 1.3)), 0xd9d1bf, 0, 2.37, -0.05, 0.06); F(as(SK.board, Bx(3.0, 1.75, 0.05)), 0x6f7f70, 0, 1.12, -0.6); for (const x of [-1.5, 1.5]) F(as(SK.board, Bx(0.05, 0.85, 0.85)), 0x6f7f70, x, 0.72, -0.14);
  for (let i = 0; i < 4; i++) F(as(SK.wood, RB(2.3, 0.035, 0.085, 0.01)), 0x8a5a36, 0, 0.46, -0.45 + i * 0.1); for (const x of [-0.95, 0.95]) F(as(SK.iron, RB(0.05, 0.44, 0.36, 0.01)), g, x, 0.22, -0.3);
  F(as(SK.paint, RB(0.62, 0.82, 0.03, 0.008)), 0xe9e2cc, 0.95, 1.4, -0.555); for (let i = 0; i < 9; i++) F(as(SK.paint, Bx(0.46, 0.014, 0.006)), i ? 0x6b7074 : 0x9c2a20, 0.95, 1.72 - i * 0.075, -0.537); F(as(SK.paint, RB(0.62, 0.82, 0.03, 0.008)), 0x3f7f86, -0.95, 1.4, -0.555); F(as(SK.paint, CyZ(0.14, 0.14, 0.006, 20)), 0xf0dfae, -0.85, 1.55, -0.537); F(as(SK.paint, Bx(0.52, 0.22, 0.006)), 0x1f4650, -0.95, 1.18, -0.537);
  signPost(list, plates, [p[0] + Math.cos(ry) * 2.1 + Math.sin(ry) * 0.5, p[1], p[2] - Math.sin(ry) * 2.1 + Math.cos(ry) * 0.5], ry + Math.PI / 2, [[SIGN.bus, 0.56]], 2.6);
}
