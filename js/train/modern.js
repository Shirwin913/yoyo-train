/* 現代列車共用的零件：亮面烤漆、鋼輪、轉向架、駕駛台螢幕、自動連結器 */
'use strict';

const glossPaint = mirrors(shadeInTunnel(keep(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.06, clearcoat: 0.65, clearcoatRoughness: 0.14, envMapIntensity: 0.8 })), 0.1), 0.7);
/* 隔熱玻璃只畫朝外的一面：從外面看是深色反光，從車內看出去是清楚的 */
const tintGlass = mirrors(shadeInTunnel(keep(TM({ color: 0x0e1418, transparent: true, opacity: 0.58, roughness: 0.05, metalness: 0.1, envMapIntensity: 1.7 })), 0), 0.9);
const headLampMat = keep(TM({ color: 0xf2f6ff, emissive: 0xe9f1ff, emissiveIntensity: 1 })), tailLampMat = keep(TM({ color: 0xc8281c, emissive: 0xff2212, emissiveIntensity: 0.9 }));
/* 車內的布料與板材。CABIN 是車內燈的亮度，夜裡從外面也看得到車廂亮著 */
const CABIN = { value: 0 };
const cabinMat = (() => {
  const m = shadeInTunnel(keep(TM({ vertexColors: true, roughness: 0.82 })), 0.24), before = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = sh => { before.call(m, sh); sh.uniforms.cabinLit = CABIN; sh.fragmentShader = 'uniform float cabinLit;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.9, 0.74) * cabinLit;'); };
  m.customProgramCacheKey = () => key + 'cabin'; return m;
})();
const steelMat = coachMetal, STEEL = 0x8d9499;

/* P 亮面烤漆、W 會老化的烤漆、M 金屬、D 布料塑膠、I 車內、G 隔熱玻璃、C 清玻璃、L 車內燈、H 頭燈、R 尾燈 */
function modernKit(parent) {
  const mats = { P: [glossPaint], W: [coachPaint], M: [steelMat], D: [trainMatte], I: [cabinMat], G: [tintGlass, false], C: [glassMat, false], L: [carLampMat, false], H: [headLampMat, false], R: [tailLampMat, false] }, k = { lists: {}, parent };
  for (const n in mats) k[n] = grp(k.lists[n] = [], 0, 0, 0, 0);
  k.done = () => { for (const n in mats) meshOf(k.lists[n], mats[n][0], parent, mats[n][1]); };
  /* 側面的字；s 是哪一側 */
  k.text = (s, str, w, h, x, y, z, fg, bg) => { const t = textPlane(str, w, h, fg, bg); t.position.set(s * x, y, z); t.rotation.y = s * Math.PI / 2; parent.add(t); };
  return k;
}
/* 一體碾壓的車輪，內側有煞車碟盤 */
function wheelDisc(r) {
  const l = [], A = grp(l, 0, 0, 0, 0);
  A(latheX([[0, -0.1], [0.11, -0.1], [0.13, -0.05], [r * 0.55, -0.015], [r - 0.09, -0.045], [r - 0.06, 0.0], [r - 0.09, 0.055], [r * 0.55, 0.02], [0.14, 0.05], [0.12, 0.12], [0, 0.13]], 40), 0x4c5054);
  A(latheX([[r - 0.1, -0.07], [r + 0.03, -0.07], [r + 0.035, -0.045], [r + 0.005, -0.025], [r - 0.005, 0.07], [r - 0.08, 0.07], [r - 0.1, 0.05]], 48), 0xaab0b4);
  for (let i = 0; i < 6; i++) { const a = i / 6 * 6.2832; A(CyX(0.018, 0.018, 0.03, 6), 0x2c2f32, 0.055, Math.sin(a) * r * 0.42, Math.cos(a) * r * 0.42); }
  return mergeGeos(l);
}

/* 轉向架。kind：'air' 客車用、'freight' 三件式貨車用、'loco' 三軸機車用；wb 是軸距的一半 */
function truck(k, z, wb, r, kind) {
  const M = (g, c, x, y, dz, ...a) => k.M(g, c, x, y, z + (dz || 0), ...a), dark = kind === 'freight' ? 0x4a3a31 : 0x33373a, axles = kind === 'loco' ? [-wb, 0, wb] : [-wb, wb];
  for (const d of axles) M(CyX(0.075, 0.075, 1.72, 14), 0x6d7276, 0, r, d);
  for (const s of [-1, 1]) {
    if (kind === 'freight') {
      M(sidePlate([[-wb - 0.22, r + 0.1], [-wb - 0.1, r + 0.2], [-0.45, r + 0.33], [0.45, r + 0.33], [wb + 0.1, r + 0.2], [wb + 0.22, r + 0.1], [wb + 0.2, r - 0.09], [wb - 0.16, r - 0.07], [0.42, r - 0.26], [-0.42, r - 0.26], [-wb + 0.16, r - 0.07], [-wb - 0.2, r - 0.09]], [rrect(0.5, 0.36, 0.05, 0, r + 0.03, 4)], 0.11), dark, s * 1.06, 0);
      for (const q of [-0.15, 0, 0.15]) M(coil(0.058, 0.3, 4, 0.017), 0x7d6a5c, s * 1.06, r + 0.0, q);
      for (const d of axles) { M(latheX([[0, -0.09], [0.15, -0.09], [0.15, 0.04], [0.11, 0.07], [0, 0.08]], 20).rotateY(s > 0 ? 0 : Math.PI), 0x5c5148, s * 1.14, r, d); for (let i = 0; i < 3; i++) { const a = i * 2.094; M(CyX(0.018, 0.018, 0.03, 6), 0x9a9186, s * 1.215, r + Math.cos(a) * 0.07, d + Math.sin(a) * 0.07); } }
    } else {
      const e = wb + 0.42, y = r + 0.24;
      M(sidePlate([[-e, y - 0.05], [-e + 0.12, y + 0.08], [-0.62, y + 0.08], [-0.42, y - (kind === 'loco' ? 0 : 0.12)], [0.42, y - (kind === 'loco' ? 0 : 0.12)], [0.62, y + 0.08], [e - 0.12, y + 0.08], [e, y - 0.05], [e - 0.06, y - 0.15], [0.5, y - 0.18], [0.36, y - 0.3], [-0.36, y - 0.3], [-0.5, y - 0.18], [-e + 0.06, y - 0.15]], [], 0.14), dark, s * 1.08, 0);
      for (const d of axles) {
        M(RB(0.2, 0.26, 0.28, 0.05), 0x3f4447, s * 1.12, r, d); M(latheX([[0, -0.02], [0.1, -0.02], [0.1, 0.03], [0, 0.04]], 18).rotateY(s > 0 ? 0 : Math.PI), STEEL, s * 1.225, r, d);
        for (const q of [-0.2, 0.2]) M(coil(0.055, 0.2, 3, 0.018), 0xb7892e, s * 1.12, r + 0.1, d + q);
      }
      M(limb([s * 1.2, r + 0.02, z + 0.25].map((v, i) => i === 2 ? 0.25 : v), [s * 1.2, r + 0.34, 0.75], 0.035, 0.028, 10), 0xc9a13a);
      if (kind === 'air') { k.D(lathe([[0.16, 0], [0.24, 0.03], [0.26, 0.09], [0.24, 0.15], [0.26, 0.21], [0.22, 0.26], [0.1, 0.27]], 24), 0x1c1e20, s * 0.98, y - 0.08, z); M(limb([s * 1.2, y - 0.02, -0.9], [s * 1.2, y - 0.02, 0.05], 0.03, 0.03, 10), 0x7f868b); }
      else for (const q of [-0.68, 0.68]) for (const w of [-0.09, 0.09]) M(coil(0.075, 0.28, 4, 0.022), 0x6a7074, s * 1.08, y + 0.2, q + w);
      M(tube([[s * 0.98, y + 0.05, e - 0.2], [s * 1.02, y - 0.1, e], [s * 0.8, 0.16, e + 0.02], [s * 0.77, 0.08, e - 0.06]], 0.018, 6), 0x2a2c2e); /* 撒砂管 */
    }
  }
  M(RB(kind === 'freight' ? 2.1 : 1.9, 0.2, 0.42, 0.04), dark, 0, r + 0.16, 0); if (kind !== 'freight') for (const d of [-wb - 0.3, wb + 0.3]) M(RB(1.9, 0.14, 0.14, 0.03), dark, 0, r + 0.2, d);
}

/* 自動連結器與軟管；h 是到車端的距離 */
function knuckles(k, h, y) {
  for (const s of [-1, 1]) {
    k.M(RB(0.17, 0.2, h - 0.1, 0.03), 0x4a4440, 0, y, s * (h / 2 + 0.08)); k.M(RB(0.34, 0.34, 0.24, 0.05), 0x5a514a, s * 0.02, y, s * 0.13);
    k.M(RB(0.14, 0.3, 0.2, 0.05), 0x6a6058, s * 0.14, y, s * -0.03); k.M(Cy(0.035, 0.035, 0.42, 10), 0x7a7068, s * 0.12, y, s * 0.1);
    k.M(tube([[s * 0.05, y + 0.2, s * 0.16], [s * 0.3, y + 0.2, s * (h - 0.06)], [s * 1.15, y + 0.12, s * (h - 0.04)], [s * 1.2, y - 0.08, s * (h - 0.04)]], 0.013, 6), 0x9a9288);
  }
  hosePair(k, 0.36, y - 0.02, h, 0.34, 0.032, 0x17171a);
}

/* 駕駛台螢幕：車速、動力、煞車、下一站。只有在駕駛室視角才重畫 */
const dash = (() => { const c = document.createElement('canvas'); c.width = 640; c.height = 384; const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return { c, g: c.getContext('2d'), t }; })();
const dashMat = keep(new THREE.MeshBasicMaterial({ map: dash.t, color: 0xb9b9b9 }));
function screen(parent, x, y, z, w, tilt, yaw) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.6), dashMat); m.position.set(x, y, z); m.rotation.set(0, Math.PI + (yaw || 0), 0); m.rotateX(-tilt); parent.add(m); return m;
}
function drawDash() {
  const { g, t } = dash, v = speed * 3.6, max = 120, cx = 210, cy = 206, R = 150, A = u => 2.45 + u * 4.52;
  g.fillStyle = '#060b11'; g.fillRect(0, 0, 640, 384); g.textAlign = 'center'; g.textBaseline = 'middle';
  const font = (s, b) => (b ? 'bold ' : '') + s + 'px "Segoe UI","Microsoft JhengHei",sans-serif';
  const arc = (a, b, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(cx, cy, R, a, b); g.stroke(); };
  arc(A(0), A(1), 16, '#17242f'); arc(A(0), A(Math.min(1, v / max)) + 0.001, 16, v > 100 ? '#ff9b4a' : '#3fd0c0');
  for (let i = 0; i <= 12; i++) { const a = A(i / 12), c = Math.cos(a), s = Math.sin(a); g.strokeStyle = '#7f95a5'; g.lineWidth = i % 2 ? 2 : 4; g.beginPath(); g.moveTo(cx + c * (R - 14), cy + s * (R - 14)); g.lineTo(cx + c * (R - (i % 2 ? 22 : 30)), cy + s * (R - (i % 2 ? 22 : 30))); g.stroke(); if (i % 2 === 0) { g.fillStyle = '#9fb3c1'; g.font = font(19); g.fillText(i * 10, cx + c * (R - 48), cy + s * (R - 48)); } }
  g.fillStyle = '#f2f7fa'; g.font = font(86, 1); g.fillText(Math.round(v), cx, cy + 4); g.fillStyle = '#8aa0ae'; g.font = font(22); g.fillText('km/h', cx, cy + 62);
  const bar = (x, u, c, n) => { g.fillStyle = '#14212b'; g.fillRect(x, 70, 44, 230); g.fillStyle = c; g.fillRect(x, 300 - 230 * u, 44, 230 * u); g.fillStyle = '#9fb3c1'; g.font = font(21); g.fillText(n, x + 22, 324); };
  bar(430, clamp(throttle, 0, 1), '#58c26b', '動力'); bar(520, clamp(brakeAmt, 0, 1), '#e2574a', '煞車');
  const ns = nextStation(), stopped = dwell > 0 && curStop; g.textAlign = 'left'; g.fillStyle = '#dfe9ef'; g.font = font(24, 1); g.fillText(stopped ? '停靠 ' + curStop.name : ns.st ? '次站 ' + ns.st.name + '　' + (ns.d >= 1000 ? (ns.d / 1000).toFixed(1) + ' km' : Math.round(ns.d) + ' m') : '', 24, 356);
  const m = Math.floor(tod * 1440); g.textAlign = 'right'; g.font = font(24); g.fillText(String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'), 616, 32);
  t.needsUpdate = true;
}
