/* 頂點運算的快速版。一張地圖要搬動、轉向上千萬個頂點，three.js 每個點都要呼叫好幾層函式；
   這裡改成直接讀寫陣列，算式和順序與 three.js 相同，結果一模一樣 */
'use strict';

{
  const G = THREE.BufferGeometry.prototype, { applyMatrix4, computeBoundingSphere, computeVertexNormals, toNonIndexed } = G;
  /* 只處理最常見的「每點三個浮點數」，其他的照舊交給 three.js */
  const plain = a => a !== undefined && a.isBufferAttribute === true && a.itemSize === 3 && a.array instanceof Float32Array;

  G.applyMatrix4 = function (m) {
    const P = this.attributes.position, N = this.attributes.normal, e = m.elements;
    if (!plain(P) || N && !plain(N) || this.attributes.tangent || e[3] || e[7] || e[11] || e[15] !== 1) return applyMatrix4.call(this, m);
    turn(P.array, P.count * 3, e[0], e[4], e[8], e[12], e[1], e[5], e[9], e[13], e[2], e[6], e[10], e[14]); P.needsUpdate = true;
    if (N) { const k = new THREE.Matrix3().getNormalMatrix(m).elements; aim(N.array, N.count * 3, k[0], k[3], k[6], k[1], k[4], k[7], k[2], k[5], k[8]); N.needsUpdate = true; }
    if (this.boundingBox !== null) this.computeBoundingBox();
    if (this.boundingSphere !== null) this.computeBoundingSphere();
    return this;
  };
  function turn(p, n, a, b, c, d, e, f, g, h, i, j, k, l) {
    for (let q = 0; q < n; q += 3) { const x = p[q], y = p[q + 1], z = p[q + 2]; p[q] = a * x + b * y + c * z + d; p[q + 1] = e * x + f * y + g * z + h; p[q + 2] = i * x + j * y + k * z + l; }
  }
  function aim(p, n, a, b, c, d, e, f, g, h, i) {
    for (let q = 0; q < n; q += 3) {
      const x = p[q], y = p[q + 1], z = p[q + 2], X = a * x + b * y + c * z, Y = d * x + e * y + f * z, Z = g * x + h * y + i * z, s = 1 / (Math.sqrt(X * X + Y * Y + Z * Z) || 1);
      p[q] = X * s; p[q + 1] = Y * s; p[q + 2] = Z * s;
    }
  }

  G.computeBoundingSphere = function () {
    const P = this.attributes.position; if (!plain(P) || !P.count || this.morphAttributes.position) return computeBoundingSphere.call(this);
    const p = P.array, n = P.count * 3; let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity, far = 0;
    for (let q = 0; q < n; q += 3) { const x = p[q], y = p[q + 1], z = p[q + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; }
    const cx = (x0 + x1) * 0.5, cy = (y0 + y1) * 0.5, cz = (z0 + z1) * 0.5;
    for (let q = 0; q < n; q += 3) { const x = cx - p[q], y = cy - p[q + 1], z = cz - p[q + 2], d = x * x + y * y + z * z; if (!(d <= far)) far = d; }
    if (far !== far) return computeBoundingSphere.call(this); /* 座標有壞掉的，讓 three.js 照舊回報 */
    if (this.boundingSphere === null) this.boundingSphere = new THREE.Sphere();
    this.boundingSphere.center.set(cx, cy, cz); this.boundingSphere.radius = Math.sqrt(far);
  };

  G.computeVertexNormals = function () {
    const P = this.attributes.position; if (!plain(P) || this.attributes.normal && !plain(this.attributes.normal)) return computeVertexNormals.call(this);
    let N = this.attributes.normal; if (!N) this.setAttribute('normal', N = new THREE.BufferAttribute(new Float32Array(P.count * 3), 3)); else N.array.fill(0);
    const p = P.array, n = N.array, I = this.index && this.index.array, m = I ? this.index.count : P.count;
    for (let t = 0; t < m; t += 3) {
      const a = (I ? I[t] : t) * 3, b = (I ? I[t + 1] : t + 1) * 3, c = (I ? I[t + 2] : t + 2) * 3, bx = p[b], by = p[b + 1], bz = p[b + 2];
      const ux = p[c] - bx, uy = p[c + 1] - by, uz = p[c + 2] - bz, vx = p[a] - bx, vy = p[a + 1] - by, vz = p[a + 2] - bz, x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      if (!I) { n[a] = n[b] = n[c] = x; n[a + 1] = n[b + 1] = n[c + 1] = y; n[a + 2] = n[b + 2] = n[c + 2] = z; continue; }
      n[a] += x; n[a + 1] += y; n[a + 2] += z; n[b] += x; n[b + 1] += y; n[b + 2] += z; n[c] += x; n[c + 1] += y; n[c + 2] += z;
    }
    for (let q = 0; q < n.length; q += 3) { const x = n[q], y = n[q + 1], z = n[q + 2], s = 1 / (Math.sqrt(x * x + y * y + z * z) || 1); n[q] = x * s; n[q + 1] = y * s; n[q + 2] = z * s; }
    N.needsUpdate = true;
  };

  G.toNonIndexed = function () {
    const A = this.attributes, names = Object.keys(A); if (!this.index || Object.keys(this.morphAttributes).length || names.some(k => !A[k].isBufferAttribute)) return toNonIndexed.call(this);
    const I = this.index.array, n = I.length, o = new THREE.BufferGeometry();
    for (const k of names) { const { array: a, itemSize: w, normalized } = A[k], v = new a.constructor(n * w); for (let i = 0, q = 0; i < n; i++) for (let j = 0, at = I[i] * w; j < w; j++) v[q++] = a[at + j]; o.setAttribute(k, new THREE.BufferAttribute(v, w, normalized)); }
    for (const g of this.groups) o.addGroup(g.start, g.count, g.materialIndex);
    return o;
  };
}
