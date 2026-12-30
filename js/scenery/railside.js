/* 沿線設施：跟隨軌道的木電報桿、陶瓷絕緣子、懸垂電線與里程標。 */
'use strict';

function buildRailside(rand) {
  
  const wood = [], iron = [], ceramic = [], markers = [];
  const wires = [], side = 10.5, spacing = 48;
  let previous = null;
  for (let s = 0; s < L; s += spacing) {
    /* 電桿不要立在平交道的馬路上 */
    const road = crossings.find(c => Math.abs(((s - c.s) % L + 1.5 * L) % L - L / 2) < 8), at = road ? road.s + 9 : s;
    const f = frameAt(at, side), i = idxOf(at);
    const y = terrainH(f.x, f.z);
    // 保持橋、隧道、月台與水面淨空；遇到缺口便中斷電線。
    const blocked = BR[i] > 0.1 || TUL[i] > 0.1 || y < waterY + 1 ||
      Math.abs(y - f.y) > 7 || stations.some(st => {
        const d = ((s - st.sc) % L + L) % L;
        return Math.min(d, L - d) < 90;
      });
    if (blocked) { previous = null; continue; }
    const height = 7.0 + rand() * 0.35;
    const A = grp(wood, f.x, y, f.z, f.hd);
    A(Cy(0.10, 0.18, height, 10), 0x64513c, 0, height / 2 - 0.25, 0);
    A(Bx(2.6, 0.14, 0.16), 0x76614a, 0, height - 0.65, 0);
    const pins = [];
    for (const off of [-1.05, -0.45, 0.45, 1.05]) {
      const x = f.x + f.sx * off, z = f.z + f.sz * off;
      grp(iron, x, y + height - 0.49, z, 0)(Cy(0.025, 0.025, 0.24, 6), 0x45474a);
      grp(ceramic, x, y + height - 0.39, z, 0)(Cy(0.075, 0.10, 0.13, 10), 0xb7b9aa);
      pins.push([x, y + height - 0.32, z]);
    }
    if (previous) for (let k = 0; k < pins.length; k++) {
      const a = previous[k], b = pins[k];
      for (let j = 0; j < 12; j++) for (const t of [j / 12, (j + 1) / 12])
        wires.push(lerp(a[0], b[0], t), lerp(a[1], b[1], t) - 4 * t * (1 - t) * 0.7, lerp(a[2], b[2], t));
    }
    previous = pins;
  }
  // 與電報桿共用合併網格，避免每根設施增加一次繪圖呼叫。
  meshOf(wood, vcMat, world); meshOf(iron, trainMetal, world);
  meshOf(ceramic, trainMatte, world);
  if (wires.length) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3));
    world.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x353531, transparent: true, opacity: 0.65 })));
  }
  for (let s = 0; s < L; s += 200) {
    if (TUL[idxOf(s)] > 0.1 || BR[idxOf(s)] > 0.1) continue;
    const f = frameAt(s, -4.5), y = terrainH(f.x, f.z);
    if (y < waterY || Math.abs(y - f.y) > 2) continue;
    const A = grp(markers, f.x, y, f.z, f.hd);
    A(Bx(0.18, 0.7, 0.16), 0xc8c6b9, 0, 0.32, 0);
    A(Bx(0.185, 0.16, 0.165), 0x3b3d3a, 0, 0.12, 0);
  }
  meshOf(markers, vcMat, world);
}
