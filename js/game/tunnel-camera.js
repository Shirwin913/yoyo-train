/* 進出隧道的鏡頭：第三人稱收進洞裡跟著車走，電影視角在洞內、洞外切換 */
'use strict';

/* hold：0 完全自由，1 完全由隧道決定鏡頭位置；side：+1 在車頭前面回望，-1 在車尾上方往前看 */
const RIDE = { t: null, side: 1, hold: 0, base: 0, out: false, res: new THREE.Vector3(), rel: new THREE.Vector3(), res2: new THREE.Vector3(), rel2: new THREE.Vector3() };
let eyeTun = 0; /* 眼睛適應黑暗的程度，比 camTun 慢 */
const _ridePos = new THREE.Vector3(), _rideLook = new THREE.Vector3();

/* 離車頭最近的隧道；p 是車頭中心過了起點洞口幾公尺 */
function nearTunnel(s) {
  let best = null, far = 195;
  for (const t of tunnels) {
    const len = t.s1 - t.s0; let p = (((s - t.s0) % L) + L) % L; if (p > (L + len) / 2) p -= L;
    const o = Math.max(-p, p - len, 0); if (o < far) { far = o; best = { t, p, len }; }
  }
  return best;
}
/* pos、look 是自由環繞算好的鏡頭位置與目標，靠近隧道時就地改掉 */
function rideTunnel(pos, look, lp, dt) {
  const s = sHead - vehicles[0].len / 2, n = orbitDist > (RIDE.out ? 56 : 64) ? null : nearTunnel(s);
  if (RIDE.out !== orbitDist > (RIDE.out ? 56 : 64)) { RIDE.out = !RIDE.out; RIDE.t = null; } /* 拉得很遠就留在山外看風景 */
  if (!n) { RIDE.hold = 0; RIDE.t = null; RIDE.res.set(0, 0, 0); RIDE.res2.set(0, 0, 0); return 0; }
  const f0 = frameAt(s, 0), dx = pos.x - lp.x, dz = pos.z - lp.z, along = dx * f0.tx + dz * f0.tz, wide = dx * f0.sx + dz * f0.sz;
  if (RIDE.hold < 0.02 || !RIDE.t) RIDE.side = along > 0 ? 1 : -1; else RIDE.side = lerp(RIDE.side, along > 0 ? 1 : -1, 1 - Math.exp(-dt * 3));
  const front = RIDE.side > 0, len = n.len, q = front ? len - n.p : n.p; /* 鏡頭在前方時，把隧道倒過來看就是同一件事 */
  const far = Math.abs(along), deep = clamp(far, 17, front ? 23 : 19);
  const hold = smooth(-52, 8, q) * (1 - smooth(len + deep + 4, len + deep + 72, q)), W = smooth(-130, -60, q) * (1 - smooth(len + deep + 80, len + deep + 150, q));
  const A = lerp(far, deep, hold) * lerp(1, Math.abs(RIDE.side), hold), c = q - A, e = c < 0 ? -c : Math.max(0, c - len);
  /* 離洞口越近，能偏左右、能抬高的範圍越小 */
  const wide0 = front ? 1.3 : 0.7, high0 = front ? 3.7 : 6.0, room = 0.75 * e + 0.02 * e * e;
  const w = lerp(clamp(wide, -wide0 - room, wide0 + room), clamp(wide, -wide0, wide0), hold), f = frameAt(s + (front ? A : -A), w);
  const high = high0 + room, low = Math.min(high, lerp(1.9, 5.5, front && A > 9 ? 0 : smooth(3.6, 2.4, Math.abs(w)))), h = pos.y - f.y;
  let y = f.y + Math.max(low, lerp(Math.min(h, high), Math.min(h, high0), hold)); if (e > 2 && Math.abs(w) > 3.6) y = Math.max(y, terrainH(f.x, f.z) + 0.9 + 1.2 * smooth(6, 8.5, Math.abs(w)));
  pos.lerp(_ridePos.set(f.x, y, f.z), W);
  const g = frameAt(s + (front ? 4 : 6), 0); look.lerp(_rideLook.set(g.x, g.y + (front ? 2.7 : 3.1), g.z), hold);
  /* 兩座隧道靠得很近時，換到下一座的那一刻不要跳 */
  if (RIDE.t && RIDE.t !== n.t) { RIDE.res.add(RIDE.rel).sub(_ridePos.copy(pos).sub(lp)); RIDE.res2.add(RIDE.rel2).sub(_ridePos.copy(look).sub(lp)); }
  RIDE.t = n.t; RIDE.rel.copy(pos).sub(lp); RIDE.rel2.copy(look).sub(lp);
  const fade = Math.exp(-dt * 1.6); pos.add(RIDE.res.multiplyScalar(fade)); look.add(RIDE.res2.multiplyScalar(fade));
  return RIDE.hold = hold;
}
/* 洞裡空間窄，視野稍微拉寬；出洞後恢復原本的焦距 */
function widenInTunnel(k) {
  if (!k && !RIDE.base) return; if (!RIDE.base) RIDE.base = camera.fov;
  camera.fov = RIDE.base + 13 * k; camera.updateProjectionMatrix(); if (!k) RIDE.base = 0;
}
const besideStation = s => stations.some(st => Math.abs(((s - st.sc) % L + 1.5 * L) % L - L / 2) < 62);
/* 電影視角架在路邊等車的位置：先隨機想幾個，挑一個整段路都看得到火車的，不讓山或隧道擋住 */
function trialShot() {
  const ub = upcoming(bridges, 'mid', 520), ut = upcoming(tunnels, 's0', 420), r = Math.random(), side = Math.random() < 0.5 ? 1 : -1;
  if (ub && ub.d > 70 && r < 0.55) { const f = frameAt(ub.o.mid, side * (35 + Math.random() * 45)); return { x: f.x, y: Math.max(terrainH(f.x, f.z), waterY) + 3 + Math.random() * 10, z: f.z, s: sHead + ub.d, fov: 50 }; }
  if (ut && ut.d > 50 && r < 0.8) { const f = frameAt(ut.o.s0 - 28, side * (9 + Math.random() * 8)); return { x: f.x, y: Math.max(terrainH(f.x, f.z), f.y) + 2.5 + Math.random() * 3, z: f.z, s: sHead + ut.d - 10, fov: 45 }; }
  let s = sHead + 110 + Math.random() * 90, o = side; if (tunnelAt(s) > -16) s -= nearTunnel(s).p + 26; /* 不要架在山頂上 */
  const aerial = Math.random() < 0.3; let dist = aerial ? 30 + Math.random() * 30 : 12 + Math.random() * 22;
  /* 在鎮上站在房子和軌道之間，經過車站時站在月台對面，才不會被牆擋住 */
  if (!aerial && zoneArr && zoneArr[idxOf(s)] === 1) dist = 8 + Math.random() * 6; if (!aerial && besideStation(s)) { o = -1; if (stations.some(t => t.hill && Math.abs(((s - t.sc) % L + 1.5 * L) % L - L / 2) < 75)) dist = 7 + Math.random() * 4; }
  const f = frameAt(s, o * dist); return { x: f.x, y: Math.max(terrainH(f.x, f.z), waterY) + (aerial ? 35 + Math.random() * 30 : 2 + Math.random() * 6), z: f.z, s, fov: aerial ? 50 : 35 + Math.random() * 25 };
}
function seesTrack(c, s) {
  if (tunnelAt(s) > 1) return 0; const f = frameAt(s, 0), y = f.y + 2.6;
  for (let i = 1; i < 16; i++) { const k = i / 16; if (terrainH(lerp(c.x, f.x, k), lerp(c.z, f.z, k)) > lerp(c.y, y, k) - 0.2) return 0; }
  return 1;
}
function pickShot() {
  let best = null, top = -1;
  for (let n = 0; n < 16 && top < 7; n++) { const c = trialShot(); let v = 0; if (onWest(c.x, c.z, 2.5) && c.y - groundY(c.x, c.z) < 24) { if (!best) best = c; continue; } for (let i = 0; i < 8; i++) v += seesTrack(c, lerp(sHead - 4, c.s + 14, i / 7)); if (v > top) { top = v; best = c; } }
  return best;
}
/* 電影視角：車頭進洞後切到洞裡回望，快出洞時切到另一頭的洞口外面等 */
function cineTunnel(lp, dt) {
  const s = sHead - vehicles[0].len / 2, n = nearTunnel(s), inside = n && n.p > 9 && n.p < n.len - 1;
  const stay = !inside && cine.mode === 'out' && sHead - cine.s < 70, want = inside ? (n.p < n.len - 27 ? 'in' : 'out') : stay ? 'out' : '';
  if (want !== cine.mode || (inside && cine.t !== n.t)) {
    const fresh = want !== ''; if (!fresh && cine.mode) cine.s = -1e9;
    cine.mode = want; cine.t = n && n.t; cine.side = Math.random() < 0.5 ? 1 : -1;
    if (want === 'out') { const back = 30 + Math.random() * 14; if (besideStation(n.t.s1 + back)) cine.side = -1; const f = frameAt(n.t.s1 + back, cine.side * (5.2 + Math.random() * 3)); cine.pos.set(f.x, Math.max(terrainH(f.x, f.z) + 1.7, f.y + 1.2 + Math.random() * 2.2), f.z); cine.fov = 38; cine.s = sHead + (n.len - n.p) - 8; const m = frameAt(n.t.s1, 0); camLook.set(m.x, m.y + 3.4, m.z); }
    if (want === 'in') { cine.fov = 54; cine.p0 = n.p; camLook.copy(lp).setY(lp.y + 2.4); }
    if (fresh) { camera.fov = cine.fov; camera.updateProjectionMatrix(); camInit = true; }
  }
  if (want === 'in') { const k = smooth(0, 1, (n.p - cine.p0) / Math.max(20, n.len - 27 - cine.p0)), f = frameAt(s + lerp(22, 14.5, k), cine.side * lerp(1.7, 1.2, k)); cine.pos.set(f.x, f.y + lerp(1.5, 2.9, k), f.z); }
  /* 等車出洞的時候先對著洞口，看到車頭才跟上 */
  if (want === 'out' && n && n.t === cine.t && n.p < n.len + 2) { const m = frameAt(n.t.s1, 0); _rideLook.set(m.x, m.y + 3.4, m.z); return _rideLook; }
  return null;
}
