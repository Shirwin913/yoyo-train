/* 細緻建模工具：倒角方塊、旋轉成形、彎管、鏤空板、鉚釘、逐排瓦片。只在寫實畫質使用 */
'use strict';

/* 由頂點與法線陣列做成幾何體 */
function rawGeo(pos, nor) {
  const g = new THREE.BufferGeometry();
  const own = a => new THREE.BufferAttribute(a instanceof Float32Array ? a : new Float32Array(a), 3);
  g.setAttribute('position', own(pos));
  if (nor) g.setAttribute('normal', own(nor)); else g.computeVertexNormals();
  return g;
}

/* 倒角方塊的 132 個頂點永遠是同樣的排法，先排好一次。axis 是每個頂點朝哪個軸，side 是它在三個軸的正或負那一側 */
const RB_PLAN = (() => {
  const axis = [], side = [], H = 1, b = 0.1;
  const V = (ax, s) => ({ ax, s, p: [0, 1, 2].map(i => s[i] * (i === ax ? H : H - b)), n: [0, 1, 2].map(i => i === ax ? s[i] : 0) });
  const tri = (a, c, e) => {
    const u = [0, 1, 2].map(i => c.p[i] - a.p[i]), v = [0, 1, 2].map(i => e.p[i] - a.p[i]);
    const x = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const out = x.reduce((t, q, i) => t + q * (a.n[i] + c.n[i] + e.n[i]), 0) >= 0;
    for (const q of out ? [a, c, e] : [a, e, c]) { axis.push(q.ax); side.push(...q.s); }
  };
  const quad = (a, c, e, f) => { tri(a, c, e); tri(a, e, f); };
  const S = [-1, 1], at = o => [0, 1, 2].map(i => o[i]);
  for (let ax = 0; ax < 3; ax++) {
    const u = (ax + 1) % 3, v = (ax + 2) % 3;
    for (const s of S) quad(...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => V(ax, at({ [ax]: s, [u]: p, [v]: q }))));
    for (const su of S) for (const sv of S) { /* 沿 ax 方向的邊 */
      const k = t => at({ [ax]: t, [u]: su, [v]: sv });
      quad(V(u, k(-1)), V(u, k(1)), V(v, k(1)), V(v, k(-1)));
    }
  }
  for (const x of S) for (const y of S) for (const z of S) tri(V(0, [x, y, z]), V(1, [x, y, z]), V(2, [x, y, z]));
  return { axis: Uint8Array.from(axis), side: Int8Array.from(side) };
})();
/* 倒角方塊：每個面保持平整，邊緣用法線過渡，看起來像圓角 */
function RB(w, h, d, b) {
  if (!FINE) return Bx(w, h, d);
  const H = [w / 2, h / 2, d / 2], { axis, side } = RB_PLAN, pos = new Float32Array(side.length), nor = new Float32Array(side.length);
  b = Math.min(b === undefined ? 0.03 : b, 0.45 * Math.min(w, h, d)); const I = [H[0] - b, H[1] - b, H[2] - b];
  for (let v = 0, q = 0; v < axis.length; v++) { const ax = axis[v]; pos[q] = side[q] * I[0]; pos[q + 1] = side[q + 1] * I[1]; pos[q + 2] = side[q + 2] * I[2]; pos[q + ax] = side[q + ax] * H[ax]; nor[q + ax] = side[q + ax]; q += 3; }
  return rawGeo(pos, nor);
}

/* 旋轉成形。pts 是 [半徑, 高度]，由下往上走是外表面；轉折大的地方自動保留銳邊 */
function lathe(pts, seg) {
  seg = seg || 32;
  const N = [], S = [], C = []; let n = 0;
  for (let k = 0; k <= seg; k++) { const t = k / seg * Math.PI * 2; S.push(Math.sin(t)); C.push(Math.cos(t)); }
  for (let j = 0; j < pts.length - 1; j++) {
    n += seg * ((pts[j][0] > 0 ? 3 : 0) + (pts[j + 1][0] > 0 ? 3 : 0));
    const dr = pts[j + 1][0] - pts[j][0], dy = pts[j + 1][1] - pts[j][1], l = Math.hypot(dr, dy) || 1;
    N.push([dy / l, -dr / l]);
  }
  const blend = (a, b) => {
    if (!b || a[0] * b[0] + a[1] * b[1] < 0.72) return a;
    const x = a[0] + b[0], y = a[1] + b[1], l = Math.hypot(x, y); return [x / l, y / l];
  };
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let w = 0;
  const put = (p, n, e, s, c) => { pos[w] = S[e] * p[0]; pos[w + 1] = p[1]; pos[w + 2] = C[e] * p[0]; nor[w] = s * n[0]; nor[w + 1] = n[1]; nor[w + 2] = c * n[0]; w += 3; };
  for (let j = 0; j < N.length; j++) {
    const a = pts[j], b = pts[j + 1], n0 = blend(N[j], N[j - 1]), n1 = blend(N[j], N[j + 1]);
    for (let k = 0; k < seg; k++) {
      let s0 = S[k], c0 = C[k], s1 = S[k + 1], c1 = C[k + 1]; if (seg <= 6) { const t = (k / seg * Math.PI * 2 + (k + 1) / seg * Math.PI * 2) / 2; s0 = s1 = Math.sin(t); c0 = c1 = Math.cos(t); } /* 邊很少的，一面就是一塊平面 */
      if (a[0] > 0) { put(a, n0, k, s0, c0); put(a, n0, k + 1, s1, c1); put(b, n1, k + 1, s1, c1); }
      if (b[0] > 0) { put(a, n0, k, s0, c0); put(b, n1, k + 1, s1, c1); put(b, n1, k, s0, c0); }
    }
  }
  return rawGeo(pos, nor);
}
const latheZ = (p, s) => lathe(p, s).rotateX(Math.PI / 2);
const latheX = (p, s) => lathe(p, s).rotateZ(-Math.PI / 2);

/* 沿著點彎曲的管子 */
function tube(pts, r, seg, closed, n) {
  const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), !!closed, 'catmullrom', 0.5);
  return new THREE.TubeGeometry(c, n || pts.length * 5, r, seg || 8, !!closed);
}
/* 平面上的封閉框條（窗框）；axis 是平面的法線方向，轉角不會扭曲 */
function bead(pts, r, axis) {
  const N = new THREE.Vector3(...axis), P = pts.map(p => new THREE.Vector3(...p)).filter((p, i, a) => p.distanceTo(a[(i + 1) % a.length]) > 1e-4), pos = [], nor = [], q = 8;
  const ring = P.map((p, i) => { const t = P[(i + 1) % P.length].clone().sub(P[(i + P.length - 1) % P.length]).normalize(), u = t.cross(N); return [...Array(q)].map((_, k) => { const a = k / q * Math.PI * 2, n = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(N, Math.sin(a)); return [p.clone().addScaledVector(n, r), n]; }); });
  for (let i = 0; i < P.length; i++) for (let k = 0; k < q; k++) { const A = ring[i], B = ring[(i + 1) % P.length], k2 = (k + 1) % q; for (const [v, n] of [A[k], B[k], B[k2], A[k], B[k2], A[k2]]) { pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z); } }
  /* 確認面朝外 */
  const a = new THREE.Vector3(...pos.slice(0, 3)), b = new THREE.Vector3(...pos.slice(3, 6)).sub(a), c = new THREE.Vector3(...pos.slice(6, 9)).sub(a);
  if (b.cross(c).dot(new THREE.Vector3(...nor.slice(0, 3))) < 0) for (let i = 0; i < pos.length; i += 9) for (const z of [pos, nor]) for (let j = 0; j < 3; j++) { const t = z[i + 3 + j]; z[i + 3 + j] = z[i + 6 + j]; z[i + 6 + j] = t; }
  return rawGeo(pos, nor);
}
/* 兩點之間的桿子，可以一頭粗一頭細 */
function limb(p, q, r0, r1, seg) {
  const a = new THREE.Vector3(...p), b = new THREE.Vector3(...q), d = b.clone().sub(a), l = d.length();
  const g = new THREE.CylinderGeometry(r1 === undefined ? r0 : r1, r0, l, seg || 8, 1);
  g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())));
  return g.translate((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2);
}
/* 螺旋彈簧 */
function coil(r, h, turns, w) {
  const p = []; for (let i = 0; i <= turns * 8; i++) { const a = i / 8 * Math.PI * 2; p.push([Math.cos(a) * r, h * i / (turns * 8) - h / 2, Math.sin(a) * r]); }
  return tube(p, w, 5, false, turns * 10);
}

/* 圓角矩形的點；中心在 (x, y) */
function rrect(w, h, r, x, y, n) {
  const o = []; n = n || 6; x = x || 0; y = y || 0;
  [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]].forEach(([sx, sy, q]) => {
    for (let i = 0; i <= n; i++) { const a = (q + i / n) * Math.PI / 2; o.push([x + sx * (w / 2 - r) + Math.cos(a) * r, y + sy * (h / 2 - r) + Math.sin(a) * r]); }
  });
  return o;
}
/* 有厚度的平板，可以挖洞；畫在 xy 平面，厚度沿 z 置中 */
function plate(outline, holes, t) {
  const V = a => a.map(p => new THREE.Vector2(p[0], p[1]));
  const s = new THREE.Shape(V(outline)); for (const h of holes || []) s.holes.push(new THREE.Path(V(h)));
  const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 1 });
  return g.translate(0, 0, -t / 2);
}
/* 把 xy 平面的板子立成側板：板的 x 變成 z 方向 */
const sidePlate = (o, h, t) => plate(o, h, t).rotateY(-Math.PI / 2);
const rivet = () => new THREE.SphereGeometry(0.026, 6, 3, 0, Math.PI * 2, 0, Math.PI / 2);

/* 貼字的小牌子 */
function textPlane(text, w, h, fg, bg, font) {
  const c = document.createElement('canvas'); c.width = 512; c.height = Math.max(32, Math.round(512 * h / w));
  const g = c.getContext('2d'); if (bg) { g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); }
  g.fillStyle = fg; if (!bg) { g.globalAlpha = 0.012; g.fillRect(0, 0, c.width, c.height); g.globalAlpha = 1; } /* 透明處也帶字色，縮小時邊緣才不會發黑 */
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = 'bold ' + Math.round(c.height * (font || 0.72)) + 'px Georgia,"PingFang TC","Microsoft JhengHei",serif';
  g.fillText(text, c.width / 2, c.height * 0.54, c.width * 0.94);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), shadeInTunnel(keep(TM({ map: t, transparent: !bg, alphaTest: bg ? 0 : 0.05, roughness: 0.4, metalness: 0.3 })), 0.12));
  m.receiveShadow = true; return m;
}

/* 斜屋頂：底板、逐排錯落的瓦片、屋脊、封簷板、簷溝，山牆改用牆面顏色。
   r、len、s 與 prismX / prismZ 相同，y 是屋簷高度 */
function roofOn(A, axis, r, len, s, col, x, y, z, gable, ov) {
  
  ov = ov === undefined ? 0.35 : ov;
  const hw = r * 0.866, H = 1.5 * r * s, S = Math.hypot(hw, H), a = Math.atan2(H, hw), ca = Math.cos(a), sa = Math.sin(a);
  const put = (g, c, k) => { if (axis === 'z') g.rotateY(Math.PI / 2); if (k) g.userData.skin = k; A(g, c, x, y, z); };
  put(prismX(r * 0.985, len - 2 * ov).scale(1, s, 1).translate(0, 0.5 * r * s - 0.03, 0), gable === undefined ? col : gable);
  const base = new THREE.Color(col), shade = [0.84, 0.95, 1.05, 1.16].map(v => base.clone().multiplyScalar(v)), P = shade.map(() => []), Q = shade.map(() => []);
  const nC = Math.max(4, Math.round(S / Math.max(0.3, S / 26))), nX = Math.max(3, Math.round(len / Math.max(0.42, len / 34))), rnd = mulberry32(Math.round(r * 977 + len * 31));
  for (const sd of [-1, 1]) {
    if (!FINE) { put(Bx(len, 0.22, S + 0.2).rotateX(sd * a).translate(0, H / 2 + 0.05, sd * hw / 2), col, SK.tile); continue; } /* 遠景版 */
    put(Bx(len, 0.09, S + 0.16).rotateX(sd * a).translate(0, H / 2, sd * hw / 2), 0x4a372a, SK.wood);
    const pt = (px, u, h) => [px, H - u * sa + h * ca, sd * (u * ca + h * sa)];
    const n = [0, ca, sd * sa], f = [0, -sa, sd * ca];
    const quad = (k, p, nn) => { const o = sd > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]; for (const i of o) { P[k].push(...p[i]); Q[k].push(...nn); } };
    for (let c = 0; c < nC; c++) for (let i = 0; i < nX; i++) {
      const off = c % 2 ? 0.5 : 0, x0 = -len / 2 + Math.max(0, (i - off) / nX) * len, x1 = -len / 2 + Math.min(1, (i + 1 - (i === nX - 1 ? 0 : off)) / nX) * len;
      const u0 = S * c / nC, u1 = S * (c + 1) / nC + 0.05, k = Math.floor(rnd() * 4), h = 0.055 + rnd() * 0.014;
      quad(k, [pt(x0, u1, h + 0.045), pt(x1, u1, h + 0.045), pt(x1, u0, h), pt(x0, u0, h)], n);
      quad(k, [pt(x0, u1, h - 0.03), pt(x1, u1, h - 0.03), pt(x1, u1, h + 0.045), pt(x0, u1, h + 0.045)], f);
    }
    for (const e of [-1, 1]) put(Bx(0.08, 0.26, S + 0.14).rotateX(sd * a).translate(e * len / 2, H / 2, sd * hw / 2), 0x5a4030, SK.wood);
    if (len > 4) put(Cy(0.08, 0.08, len, 8).rotateZ(Math.PI / 2).translate(0, -0.02, sd * (hw + 0.16)), 0x5b5f63, SK.iron);
  }
  if (!FINE) return;
  P.forEach((p, k) => { if (p.length) put(rawGeo(p, Q[k]), shade[k], SK.tile); });
  const caps = Math.max(3, Math.round(len / 0.5));
  for (let i = 0; i < caps; i++) put(Cy(0.13, 0.115, len / caps + 0.03, 8).rotateZ(Math.PI / 2).translate(-len / 2 + (i + 0.5) * len / caps, H + 0.06, 0), shade[(i % 2) + 1], SK.tile);
}

/* 圓錐與四角錐屋頂：一圈一圈疊起來的石板瓦 */
function shingleCone(r, h, seg) {
  const n = Math.max(5, Math.min(16, Math.round(h / 0.45))), p = [[0, -h / 2], [r, -h / 2]];
  for (let k = 0; k < n; k++) { const t0 = k / n, t1 = (k + 1) / n, y1 = -h / 2 + t1 * h; p.push([r * (1 - t1) + (k < n - 1 ? 0.0 : 0), y1]); if (k < n - 1) p.push([r * (1 - t1) + r * 0.028 + 0.02, y1 - 0.01]); }
  return lathe(p, seg);
}

/* 窗框四邊、窗台與窗楣。face 是朝向：'z' 或 'x'，s 是正反面 */
function winTrim(A, face, x, y, z, s, w, h, col, deep) {
  if (!FINE) return;
  deep = (deep || 0.09) + 0.05; const o = s * deep / 2;
  const B = (bw, bh, bd, u, v, e) => face === 'z' ? A(Bx(bw, bh, bd), col, x + u, y + v, z + o + s * (e || 0)) : A(Bx(bd, bh, bw), col, x + o + s * (e || 0), y + v, z + u);
  B(0.09, h, deep, -w / 2, 0); B(0.09, h, deep, w / 2, 0); B(w + 0.18, 0.12, deep + 0.05, 0, h / 2 + 0.03); B(w + 0.26, 0.08, deep + 0.12, 0, -h / 2 - 0.02, 0.05);
}
