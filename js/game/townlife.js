/* 小鎮的日常：會停紅燈和平交道的車子、走在街上的行人 */
'use strict';

const FOLK = [], WALKERS = [], ROADS = [], PARKED = [];
/* 路口號誌：車行綠燈 → 黃燈 → 行人綠燈 */
const LIGHTS = { t: 0, car: 'green', walk: false, left: 0, face: '' };
const T_GREEN = 17, T_AMBER = 3, T_CLEAR = 2, T_WALK = 13, T_ALL = T_GREEN + T_AMBER + T_CLEAR + T_WALK + T_CLEAR;
function resetTown() { FOLK.length = WALKERS.length = ROADS.length = PARKED.length = 0; TOWN_MAP.c = null; LIGHTS.t = 0; }

/* ---------- 車子 ---------- */
/* 繞一圈的車道。pts 是世界座標的點，每公尺重新取樣一次 */
class Loop {
  constructor(pts) {
    const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), true, 'centripetal'); c.arcLengthDivisions = pts.length * 12; this.len = c.getLength(); this.n = Math.round(this.len); this.p = c.getSpacedPoints(this.n);
    this.p.length = this.n; this.cars = []; this.stops = []; this.unit = this.len / this.n; const dir = i => this.p[(i + 2) % this.n].clone().sub(this.p[(i + this.n - 2) % this.n]);
    this.vmax = this.p.map((_, i) => { const a = dir(i), b = dir((i + 4) % this.n), t = Math.abs(Math.atan2(a.x * b.z - a.z * b.x, a.x * b.x + a.z * b.z)) / (4 * this.unit); return clamp(Math.sqrt(1.6 / Math.max(t, 0.004)), 2.4, 30); });
    for (let k = 0; k < 2; k++) for (let i = this.n * 2 - 1; i >= 0; i--) { const j = i % this.n; this.vmax[j] = Math.min(this.vmax[j], Math.sqrt(this.vmax[(j + 1) % this.n] ** 2 + 2 * 1.3 * this.unit)); } /* 進彎前先減速 */
  }
  at(s, out) { const u = ((s / this.unit) % this.n + this.n) % this.n, i = Math.floor(u); return out.copy(this.p[i % this.n]).lerp(this.p[(i + 1) % this.n], u - i); }
  /* 車道上離這一點最近的位置 */
  where(p) { let b = 0, d = 1e18; this.p.forEach((q, i) => { const e = (q.x - p[0]) ** 2 + (q.z - p[2]) ** 2; if (e < d) { d = e; b = i; } }); return b * this.unit; }
  stop(p, shut, amber) { this.stops.push({ s: this.where(p), shut, amber }); }
  add(kind, part, rnd, more) { const len = CARS[kind].length; this.cars.push(Object.assign({ kind, len, s: part * this.len, v: 4, top: (kind === 'bus' ? 7 : 8) * (0.9 + 0.25 * rnd()), color: kind === 'taxi' ? TAXI_YELLOW : CAR_COLORS[Math.floor(rnd() * CAR_COLORS.length)], spin: 0, side: 0, brake: 0, x: 0, y: -999, z: 0, hd: 0, pitch: 0 }, more || {})); }
  update(dt) {
    const L_ = this.len, gapTo = (a, b) => ((b - a) % L_ + L_) % L_;
    for (const c of this.cars) {
      let free = 200, v = Math.min(c.top, this.vmax[Math.floor(c.s / this.unit) % this.n]); const nose = c.s + c.len / 2;
      for (const o of this.cars) if (o !== c && o.side < 1.4) free = Math.min(free, gapTo(c.s, o.s) - (c.len + o.len) / 2 - 1.8);
      for (const k of this.stops) { let d = gapTo(nose, k.s); if (d > L_ - 0.8) d = 0; /* 稍微壓線也要停 */ if (d < 45 && k.shut() && !(k.amber && k.amber() && c.v * c.v / (2 * Math.max(d, 0.1)) > 2.6)) free = Math.min(free, d - 0.35); }
      if (Math.abs(c.x - camera.position.x) < 90 && Math.abs(c.z - camera.position.z) < 90) { const sx = Math.sin(c.hd), cz = Math.cos(c.hd); for (const w of WALKERS) { const dx = w.f.x - c.x, dz = w.f.z - c.z, f = dx * sx + dz * cz; if (f > c.len / 2 - 0.4 && f < c.len / 2 + 9 && Math.abs(dx * cz - dz * sx) < 1.5) free = Math.min(free, f - c.len / 2 - 1.2); } } /* 前面有行人就停下來等 */
      if (c.halt !== undefined) { /* 公車靠站：往路邊靠，停一下再走 */
        const d = gapTo(c.s, c.halt); if (c.wait > 0) { c.wait -= dt; free = 0; if (c.wait <= 0) c.rest = 40; } else if (c.rest > 0) c.rest -= dt; else if (d < 40) { free = Math.min(free, d); if (d < 0.5) c.wait = 9; }
        const near = c.rest > 0 ? smooth(22, 6, L_ - d) : smooth(20, 5, d); c.side = 1.75 * (c.wait > 0 ? 1 : near);
      }
      v = Math.min(v, Math.sqrt(Math.max(0, 2 * 1.7 * Math.max(0, free)))); if (free < 0.12) v = 0; const a = clamp((v - c.v) * 6, -4.5, 1.5); c.v = Math.max(0, c.v + a * dt); c.brake = lerp(c.brake, a < -0.25 || c.v < 0.05 ? 1 : 0, 1 - Math.exp(-dt * 10));
      c.s = (c.s + c.v * dt) % L_; c.spin += c.v * dt / CARS[c.kind].spec.wheel; this.place(c);
    }
  }
  place(c) {
    const [za, zb] = CARS[c.kind].spec.axle, a = this.at(c.s + za, _pa), b = this.at(c.s + zb, _pb), dx = a.x - b.x, dz = a.z - b.z, l = Math.hypot(dx, dz) || 1, k = -zb / (za - zb);
    const hd = Math.atan2(dx, dz), turn = Math.atan2(Math.sin(hd - c.hd), Math.cos(hd - c.hd)); c.steer = lerp(c.steer || 0, clamp(turn * 14, -0.5, 0.5), 0.2); c.hd = hd; c.pitch = -Math.atan2(a.y - b.y, l); c.x = lerp(b.x, a.x, k) - dz / l * c.side; c.y = lerp(b.y, a.y, k); c.z = lerp(b.z, a.z, k) + dx / l * c.side;
  }
}
const _pa = new THREE.Vector3(), _pb = new THREE.Vector3(), CAR_MAX = 140, CAR_FAR = 300, CAR_NEAR = 34; /* CAR_NEAR 公尺內用細緻模型 */
const FLEET = (() => {
  const make = (geo, mat, n, shadow, tint) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.castShadow = shadow; m.receiveShadow = true; if (tint) m.setColorAt(0, new THREE.Color(1, 1, 1)); m.count = 0; m.visible = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); return m; };
  const mats = { paint: carPaint, dull: carDull, chrome: carChrome, glass: carGlass, head: carHead, tail: carTail };
  const set = (C, n) => { const r = {}; for (const p in mats) if (C[p]) r[p] = make(C[p], mats[p], n, p === 'paint' || p === 'dull', p === 'paint' || p === 'tail'); return r; };
  const near = {}, far = {}; for (const k in CARS) { near[k] = set(CARS[k], 24); far[k] = set(CARS_FAR[k], CAR_MAX); }
  const beam = new THREE.PlaneGeometry(4.2, 11, 1, 6).rotateX(-Math.PI / 2).rotateY(Math.PI).translate(0, 0.06, 6.6); beam.userData.keep = true; const tyre = (g, n) => [make(g[0], carDull, n, true), make(g[1], carChrome, n, false)];
  return { near, far, wheel: tyre(WHEELS.near, 260), wheelFar: tyre(WHEELS.far, CAR_MAX * 6), driver: make(DRIVER_GEO, carDull, 40, false), beam: make(beam, beamMat, CAR_MAX, false) };
})();
const _cm = new THREE.Matrix4(), _cw = new THREE.Matrix4(), _cq = new THREE.Quaternion(), _ce = new THREE.Euler(0, 0, 0, 'YXZ'), _cs = new THREE.Vector3(1, 1, 1), _cc = new THREE.Color();
function drawCars() {
  const n = {}, c = camera.position, w = [0, 0]; let b = 0, dr = 0; for (const k in FLEET.near) n[k] = [0, 0]; const dir = camera.getWorldDirection(_v);
  const one = o => {
    const dx = o.x - c.x, dz = o.z - c.z, d = Math.hypot(dx, dz), N = n[o.kind]; if (d > (o.far || CAR_FAR) || (d > 30 && dx * dir.x + dz * dir.z < 0)) return; let far = d > CAR_NEAR ? 1 : 0; if (!far && N[0] >= 24) far = 1; if (N[1] >= CAR_MAX) return; const i = N[far]++;
    const S = CARS[o.kind].spec, M = FLEET[far ? 'far' : 'near'][o.kind]; _cm.compose(_ps.set(o.x, o.y, o.z), _cq.setFromEuler(_ce.set(o.pitch, o.hd, 0)), _cs); for (const p in M) M[p].setMatrixAt(i, _cm); M.paint.setColorAt(i, _cc.set(o.color));
    const on = o.brake * 1.5, lit = o.parked ? 0 : lampMat.emissiveIntensity * 0.12; M.tail.setColorAt(i, _cc.setRGB(0.42 + lit + on, 0.035 + on * 0.06, 0.03 + on * 0.04));
    const wheel = far ? FLEET.wheelFar : FLEET.wheel; if (d < 190 && w[far] < (far ? CAR_MAX * 6 : 260) - 4) S.axle.forEach((z, e) => { for (const s of [-1, 1]) { _cw.compose(_ps.set(s * S.track[e], S.wheel, z), _cq.setFromEuler(_ce.set(0, (e ? 0 : o.steer || 0) + (s < 0 ? Math.PI : 0), 0)), _cs); _cw.multiply(_m4.makeRotationX(s < 0 ? -o.spin : o.spin)).scale(_sc.setScalar(S.wheel)).premultiply(_cm); for (const m of wheel) m.setMatrixAt(w[far], _cw); w[far]++; } });
    if (!far && !o.parked && dr < 40) { _cw.makeTranslation(...S.seat).premultiply(_cm); FLEET.driver.setMatrixAt(dr++, _cw); }
    if (!o.parked && beamMat.opacity > 0.01 && d < 200 && b < CAR_MAX) { _cw.makeTranslation(0, 0, CARS[o.kind].length / 2 - 2.0).premultiply(_cm); FLEET.beam.setMatrixAt(b++, _cw); }
  };
  for (const r of ROADS) r.cars.forEach(one); PARKED.forEach(one);
  const done = (m, k) => { m.count = k; m.visible = k > 0; if (k) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } };
  for (const k in n) { for (const p in FLEET.near[k]) done(FLEET.near[k][p], n[k][0]); for (const p in FLEET.far[k]) done(FLEET.far[k][p], n[k][1]); } for (const m of FLEET.wheel) done(m, w[0]); for (const m of FLEET.wheelFar) done(m, w[1]); done(FLEET.driver, dr); done(FLEET.beam, b);
}

/* ---------- 行人 ---------- */
/* 站著等車、逛攤子的人 */
function standFolk(x, y, z, ry, rnd, more) {
  const { own } = dress(rnd, false), kind = [0, 0, 1, 1, 2, 3, 3, 4, 5, 6][Math.floor(own() * 10)]; FOLK.push(newFolk(kind, own, Object.assign({ x, y, z, ry, pose: own() < 0.28 ? 1 : 0 }, more || {})));
}
/* 沿街走的人。street 是街道；街道的 walk 是可以走的範圍，lanes 是走道，blocks 是要繞開的東西 */
function addWalker(street, rnd, q, more) {
  const kind = more && more.kind !== undefined ? more.kind : [0, 0, 0, 1, 1, 1, 2, 3, 3, 6, 6, 4][Math.floor(rnd() * 12)], f = newFolk(kind, rnd, more && more.kind ? { rainy: false } : null), lane = street.lanes[Math.floor(rnd() * street.lanes.length)];
  const w = Object.assign({ f, st: street, q, o: lane + (rnd() - 0.5) * 0.5, lane: lane + (rnd() - 0.5) * 0.5, dir: rnd() < 0.5 ? 1 : -1, v: (kind === 6 ? 0.72 : 1.05 + 0.35 * rnd()) * (kind === 4 ? 1.1 : 1), now: 0, state: 'walk', t: 0, rest: 8 + rnd() * 50, rnd, home: rnd() < 0.55, mates: [] }, more || {}); f.pose = rnd() < 0.12 ? 1 : 0;
  const k = rnd(); if (kind !== 4 && kind !== 6 && k < 0.42 && !w.alone) { const child = k < 0.17, dog = k > 0.32, m = newFolk(dog ? DOG : child ? 4 + Math.floor(rnd() * 2) : [0, 1, 1, 3, 2][Math.floor(rnd() * 5)], rnd); w.mates.push({ f: m, ahead: dog ? 0.85 : 0, side: dog ? 0.4 : child ? 0.48 : 0.62 }); if (child || dog) w.v *= 0.85; }
  WALKERS.push(w); FOLK.push(f, ...w.mates.map(m => m.f)); return w;
}
function stepWalker(w, dt) {
  const S = w.st, f = w.f; let want = 0, face = null, goal = w.lane; w.t -= dt; w.rest -= dt;
  if (w.state === 'walk') {
    want = w.v; const old = w.q; w.q += w.dir * w.now * dt;
    /* 前面有東西就先往旁邊讓 */
    for (const b of S.blocks) { const d = (b.q - w.q) * w.dir; if (d < -b.r || d > b.r + 3.5) continue; const room = b.r + 0.42; if (Math.abs(goal - b.o) < room) goal = b.o + (goal - b.o + (b.lean || 0) >= 0 ? room : -room); }
    if (S.cross && w.rest < 40) for (const c of S.cross) if ((old - c) * (w.q - c) <= 0 && w.rnd() < 0.55) { w.state = 'curb'; w.goQ = c + (w.rnd() - 0.5) * 2.2; w.from = w.o < 32 ? 0 : 1; break; }
    if (w.state === 'walk' && w.rest < 0) { w.state = 'look'; w.t = 4 + w.rnd() * 9; w.rest = 25 + w.rnd() * 60; w.turn = w.rnd() < 0.7 ? (w.o < (S.mid === undefined ? 32 : S.mid) ? Math.PI : 0) + (w.rnd() - 0.5) * 0.8 : w.rnd() * 6.28; }
    if (w.q > S.walk[1] && w.dir > 0 || w.q < S.walk[0] && w.dir < 0) { w.dir = -w.dir; w.lane = S.lanes[Math.floor(w.rnd() * S.lanes.length)]; if (S.cross) w.lane = S.lanes.find(l => (l < 32) === (w.o < 32)) + (w.rnd() - 0.5) * 0.4; }
    w.o += clamp(goal - w.o, -0.9 * dt, 0.9 * dt);
  } else if (w.state === 'look') { face = S.across(w.q) + w.turn; if (w.t < 0) w.state = 'walk'; }
  else if (w.state === 'curb') { const o = S.curb[w.from], dq = w.goQ - w.q, dO = o - w.o, d = Math.hypot(dq, dO); if (d < 0.08) { w.state = 'wait'; } else { want = w.v; const k = Math.min(1, w.now * dt / d); w.q += dq * k; w.o += dO * k; } }
  else if (w.state === 'wait') { face = S.across(w.q) + (w.from ? Math.PI : 0); if (LIGHTS.walk && LIGHTS.left > 8.6) w.state = 'over'; }
  else if (w.state === 'over') { want = Math.max(1.3, w.v * 1.15); const o = S.curb[1 - w.from], s = w.from ? -1 : 1; w.o += s * w.now * dt; if ((o - w.o) * s < 0) { w.state = 'walk'; w.lane = S.lanes.find(l => (l < 32) === (o < 32)) + (w.rnd() - 0.5) * 0.4; w.dir = w.rnd() < 0.5 ? 1 : -1; w.rest = 45 + w.rnd() * 40; } }
  w.now = lerp(w.now, want, 1 - Math.exp(-dt * 4)); const p = S.at(w.q, w.o), dx = p[0] - f.x, dz = p[2] - f.z, moved = Math.hypot(dx, dz);
  if (face === null && moved > 1e-4 && moved < 3) face = Math.atan2(dx, dz); if (face !== null) { const t = Math.atan2(Math.sin(face - f.ry), Math.cos(face - f.ry)); f.ry += t * (1 - Math.exp(-dt * 6)); }
  f.x = p[0]; f.y = p[1]; f.z = p[2]; const stride = w.now * dt / (0.80 * f.size) * Math.PI; f.phase += stride; f.go = clamp(w.now / 1.2, 0, 1);
  const s = Math.sin(f.ry), c = Math.cos(f.ry); for (const m of w.mates) { const g = m.f, near = m.f.kind === DOG ? 0.36 : g.size; g.x = f.x + s * m.ahead - c * m.side; g.z = f.z + c * m.ahead + s * m.side; g.y = f.y; g.ry = f.ry; g.phase += w.now * dt / (0.80 * near) * Math.PI; g.go = clamp(f.go * (m.f.kind === DOG ? 1 : 1 / g.size), 0, 1.15); }
  /* 夜深或下雨時，有些人就回家了。只在離鏡頭遠的時候消失或出現 */
  const gone = w.home && nightF > 0.8 || w.home && rainAmt > 0.6 && w.v > 1.2; if (gone !== !!f.hidden && f_far(f)) { f.hidden = gone; for (const m of w.mates) m.f.hidden = gone; }
}
const f_far = f => Math.hypot(f.x - camera.position.x, f.z - camera.position.z) > 55;

/* ---------- 號誌 ---------- */
function updLights(dt) {
  const A = LIGHTS; A.t = (A.t + dt) % T_ALL; const t = A.t, walk0 = T_GREEN + T_AMBER + T_CLEAR; A.car = t < T_GREEN ? 'green' : t < T_GREEN + T_AMBER ? 'amber' : 'red'; A.walk = t >= walk0 && t < walk0 + T_WALK; A.left = A.walk ? walk0 + T_WALK - t : t < walk0 ? walk0 - t : T_ALL - t + walk0;
  for (const k in TRAFFIC) TRAFFIC[k].emissiveIntensity = lerp(TRAFFIC[k].emissiveIntensity, A.car === k ? 2.1 : 0, 1 - Math.exp(-dt * 14));
  const step = A.walk ? A.left < 4 && Math.floor(t * 2.5) % 2 ? -1 : Math.floor(t * (A.left < 4 ? 9 : 5)) % 4 : 0, key = A.walk + '|' + Math.ceil(A.left) + '|' + step; if (key !== A.face) { A.face = key; drawWalkSignal(A.walk, A.left, step); }
}
function updTown(dt) {
  updLights(dt);
  for (const r of ROADS) r.update(dt); for (const w of WALKERS) stepWalker(w, dt);
  drawCars(); drawFolk(FOLK);
}
