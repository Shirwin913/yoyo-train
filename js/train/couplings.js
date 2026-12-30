/* 車廂之間的連接：螺旋車鉤、煞車軟管、安全鏈、煤水車踏板與風琴式通道。
   每一組都放在前後兩節車的中間，轉彎時跟著兩端的角度變形 */
'use strict';

/* 垂在兩端之間的鏈條；鏈環一正一側交錯 */
function hangingChain(k, x, y, half, drop, n, col) {
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n * 2 - 1, len = half * 2 / n, slope = -2 * drop * u / half;
    const g = new THREE.TorusGeometry(len * 0.42, len * 0.13, 6, 12).scale(0.62, 1, 1).rotateX(Math.PI / 2);
    if (i % 2) g.rotateZ(Math.PI / 2);
    k.M(g, col, x, y - drop * (1 - u * u), u * half, slope * -1);
  }
}

/* 軟管：接頭 → 橡膠管 → 中央的金屬對接頭 → 橡膠管 → 接頭。half 是到緩衝樑的距離 */
function hosePair(k, x, y, half, drop, r, col) {
  for (const s of [-1, 1]) {
    k.D(tube([[x, y, s * half], [x, y - 0.02, s * (half - 0.12)], [x, y - drop * 0.55, s * half * 0.52], [x, y - drop * 0.94, s * half * 0.2], [x, y - drop, 0]], r, 10, false, 30), col);
    k.M(CyZ(r * 1.45, r * 1.45, 0.07, 16), K.gold, x, y, s * (half - 0.04));
    k.M(CyZ(r * 1.3, r * 1.3, 0.05, 16), 0x9a9aa0, x, y - drop + 0.004, s * 0.075);
  }
  k.M(CyZ(r * 1.6, r * 1.6, 0.06, 18), 0x666666, x, y - drop, 0);
  k.M(RB(r * 0.9, r * 4, 0.035, 0.01), 0x666666, x, y - drop, 0.02);
}

/* 螺旋車鉤：兩端的拉鉤、U 形環，中間有螺桿與垂下的重錘把手 */
function screwCoupling(k, y, half) {
  for (const s of [-1, 1]) {
    k.M(RB(0.15, 0.2, 0.05, 0.015), 0x333338, 0, y, s * (half - 0.02));
    k.M(limb([0, y, s * half], [0, y, s * (half - 0.16)], 0.042, 0.038, 12), 0x666666);
    k.M(tube([[0, y, s * (half - 0.14)], [0, y - 0.035, s * (half - 0.21)], [0, y - 0.01, s * (half - 0.27)], [0, y + 0.075, s * (half - 0.255)], [0, y + 0.105, s * (half - 0.2)]], 0.032, 10, false, 24), 0x666666);
    const hook = s * (half - 0.225), trunnion = s * 0.12;
    k.M(tube([[-0.075, y + 0.01, trunnion], [-0.075, y + 0.015, hook * 0.86], [-0.045, y + 0.02, hook], [0.045, y + 0.02, hook], [0.075, y + 0.015, hook * 0.86], [0.075, y + 0.01, trunnion]], 0.017, 8, false, 40), 0x9a9aa0);
    k.M(CyX(0.034, 0.034, 0.2, 14), 0x555555, 0, y + 0.01, trunnion);
  }
  k.M(CyZ(0.021, 0.021, 0.36, 12), 0x9a9aa0, 0, y + 0.01, 0);
  for (let i = -8; i <= 8; i++) if (Math.abs(i) > 1) k.M(new THREE.TorusGeometry(0.022, 0.005, 5, 12), 0x9a9aa0, 0, y + 0.01, i * 0.02);
  k.M(CyZ(0.036, 0.036, 0.05, 14), 0x555555, 0, y + 0.01, 0);
  k.M(limb([0, y, 0], [0.05, y - 0.24, 0.02], 0.012, 0.012, 8), 0x9a9aa0); k.M(Sp(0.042, 14, 12), 0x555555, 0.054, y - 0.26, 0.02);
}

/* 風琴式通道：一圈圈摺起來的防水布，頂點每格依兩端車廂的位置重算 */
const FOLDS = 8;
function bellowsMesh() {
  const rings = FOLDS * 2 + 1, outer = rrect(1.74, 2.18, 0.2, 0, 2.2, 5), inner = rrect(1.52, 1.96, 0.14, 0, 2.2, 5), n = outer.length;
  const g = new THREE.BufferGeometry(), pos = new Float32Array(rings * n * 3), col = new Float32Array(rings * n * 3), idx = [];
  for (let r = 0; r < rings; r++) for (let i = 0; i < n; i++) {
    const c = r % 2 ? 0.62 : 0.12; col.set([c, c * 0.95, c * 0.9], (r * n + i) * 3);
    if (r < rings - 1) { const a = r * n + i, b = r * n + (i + 1) % n; idx.push(a, a + n, b, b, a + n, b + n); }
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals(); g.attributes.normal.setUsage(THREE.DynamicDrawUsage);
  g.userData.keep = true;
  const m = new THREE.Mesh(g, bellowsMat);
  m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.userData.profile = [inner, outer];
  return m;
}
const bellowsMat = keep(trainMatte.clone());
bellowsMat.side = THREE.DoubleSide; bellowsMat.envMapIntensity = 1.1; wear(bellowsMat); bellowsMat.customProgramCacheKey = () => 'bellows'; shadeInTunnel(bellowsMat, 0.14);

/* a：前車車尾的 z；b：後車車頭的 z；len：建模時的長度 */
let couplings = [];
function addCoupling(front, rear, a, b, len, build) {
  const g = new THREE.Group(), k = trainKit(g); build(k, len / 2); k.done(); scene.add(g);
  const c = { g, front: front.g, rear: rear.g, a, b, len, bellows: null }; couplings.push(c); return c;
}

/* 車頭與煤水車：牽引桿、過道踏板、兩側矮門、給水軟管 */
addCoupling(vehicles[0], vehicles[1], -5.72, 3.1, 0.63, (k, h) => {
  k.M(RB(0.34, 0.07, h * 2 + 0.7, 0.02), 0x444448, 0, 0.93, 0); for (const z of [-1, 1]) k.M(Cy(0.07, 0.07, 0.2, 16), 0x666666, 0, 0.93, z * (h + 0.2));
  k.M(RB(2.3, 0.03, h * 2 + 0.1, 0.008), 0x3a3a40, 0, 1.62, 0); for (let x = -1.05; x <= 1.06; x += 0.15) k.M(RB(0.02, 0.01, h * 2, 0.004), 0x555555, x, 1.638, 0);
  for (const s of [-1, 1]) {
    k.P(RB(0.045, 0.98, h * 2 - 0.05, 0.015), K.mar, s * 1.33, 2.16, 0); k.M(CyZ(0.022, 0.022, h * 2 - 0.05, 10), K.gold, s * 1.33, 2.66, 0);
    for (const y of [1.86, 2.46]) k.M(Cy(0.02, 0.02, 0.1, 10), K.gold, s * 1.36, y, h - 0.03);
    hosePair(k, s * 0.78, 1.02, h + 0.12, 0.3, 0.06, 0x232326);
    hangingChain(k, s * 1.12, 1.2, h + 0.02, 0.17, 11, 0x555555);
  }
});
/* 煤水車與第一節車廂 */
const carLink = y => (k, h) => {
  screwCoupling(k, y, h);
  hosePair(k, 0.42, y - 0.02, h, 0.42, 0.038, 0x17171a);
  hosePair(k, -0.4, y - 0.05, h, 0.36, 0.031, 0x4c3c2c);
  for (const s of [-1, 1]) hangingChain(k, s * 0.6, y - 0.05, h, 0.2, 17, 0x666666);
};
addCoupling(vehicles[1], vehicles[2], -3.21, 5.53, 1.06, (k, h) => carLink(1.1)(k, h));
/* 車廂之間：再加上車端的電線與風琴式通道 */
for (let i = 2; i < vehicles.length - 1; i++) {
  const c = addCoupling(vehicles[i], vehicles[i + 1], -5.53, 5.53, 1.04, (k, h) => {
    carLink(1.05)(k, h);
    for (const x of [-1.08, 1.02]) { k.D(tube([[x, 3.02, -h], [x, 2.98, -h * 0.8], [x, 2.62, -h * 0.3], [x, 2.58, 0], [x, 2.62, h * 0.3], [x, 2.98, h * 0.8], [x, 3.02, h]], 0.02, 8, false, 40), 0x141416); for (const s of [-1, 1]) k.M(RB(0.11, 0.15, 0.07, 0.02), 0x333338, x, 3.05, s * (h - 0.02)); }
  });
  c.bellows = bellowsMesh(); scene.add(c.bellows);
}

const cpA = new THREE.Vector3(), cpB = new THREE.Vector3(), cpQ = new THREE.Quaternion(), cpP = new THREE.Vector3(), cpM = new THREE.Matrix4(), cpInv = new THREE.Matrix4(), cpOne = new THREE.Vector3(1, 1, 1);
function placeCouplings() {
  for (const c of couplings) {
    cpA.set(0, 0, c.a).applyMatrix4(c.front.matrixWorld); cpB.set(0, 0, c.b).applyMatrix4(c.rear.matrixWorld);
    c.g.position.addVectors(cpA, cpB).multiplyScalar(0.5);
    c.g.quaternion.copy(c.front.quaternion).slerp(c.rear.quaternion, 0.5);
    c.g.scale.z = cpA.distanceTo(cpB) / c.len; c.g.updateMatrixWorld(true);
    if (!c.bellows) continue;
    /* 每一圈的位置與角度都在兩節車之間內插，轉彎時內側擠緊、外側拉開 */
    const m = c.bellows, p = m.geometry.attributes.position, prof = m.userData.profile, n = prof[0].length, rings = FOLDS * 2 + 1;
    m.position.copy(c.g.position); m.quaternion.copy(c.g.quaternion); m.updateMatrixWorld(true);
    cpInv.copy(m.matrixWorld).invert();
    const lip = c.lip === undefined ? 0.33 : c.lip; cpA.set(0, 0, c.a - lip).applyMatrix4(c.front.matrixWorld); cpB.set(0, 0, c.b + lip).applyMatrix4(c.rear.matrixWorld);
    for (let r = 0; r < rings; r++) {
      const u = r / (rings - 1), row = prof[r % 2];
      cpQ.copy(c.front.quaternion).slerp(c.rear.quaternion, u); cpP.lerpVectors(cpA, cpB, u);
      cpM.compose(cpP, cpQ, cpOne).premultiply(cpInv);
      for (let i = 0; i < n; i++) { cpP.set(row[i][0], row[i][1], 0).applyMatrix4(cpM); p.setXYZ(r * n + i, cpP.x, cpP.y, cpP.z); }
    }
    p.needsUpdate = true; m.geometry.computeVertexNormals();
  }
}
