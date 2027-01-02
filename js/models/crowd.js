/* 街上的行人：由真人掃描做成的模型（Microsoft Rocketbox，MIT 授權，條文在 js/assets/LICENSE-ROCKETBOX.txt）。
   載入時先把走路、站、坐的每一格骨架算好，存成一張「動作貼圖」；遊戲進行時由顯示卡照著擺姿勢，幾十個人也不吃 CPU */
'use strict';

const CROWD = (() => {
  const S = 1024, WALK = 64; /* 走一個循環（左右各一步）分成幾格 */
  /* 骨頭的編號：0 骨盆 1–3 脊椎 4 脖子 5 頭；左手 6–9、右手 10–13（鎖骨、上臂、前臂、手掌）；左腿 14–17、右腿 18–21（大腿、小腿、腳掌、腳趾）；22 雨傘 23 手機 */
  const PARENT = [-1, 0, 1, 2, 3, 4, 3, 6, 7, 8, 3, 10, 11, 12, 0, 14, 15, 16, 0, 18, 19, 20], BONES = 24;
  const V = (x, y, z) => new THREE.Vector3(x, y, z), turn = (pitch, yaw, roll) => new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ'));
  /* 讓 a 對準 d、同時讓 b 儘量朝 e 的旋轉 */
  const frame = (a, b) => { const y = a.clone().normalize(), z = b.clone().addScaledVector(y, -b.dot(y)).normalize(); return new THREE.Matrix4().makeBasis(V().crossVectors(y, z), y, z); };
  const aim = (a, b, d, e) => new THREE.Quaternion().setFromRotationMatrix(frame(d, e).multiply(frame(a, b).transpose()));
  /* 沿著一圈的關鍵值，平滑地接起來。keys 是 [位置 0–1, 值] */
  const along = (keys, p) => { const n = keys.length, k = i => { const c = Math.floor(i / n), q = keys[i - c * n]; return [q[0] + c, q[1]]; }; let i = -1; while (k(i + 1)[0] <= p) i++; const [a, b, c, d] = [k(i - 1), k(i), k(i + 1), k(i + 2)], h = c[0] - b[0], t = (p - b[0]) / h, m = (c[1] - a[1]) / (c[0] - a[0]) * h, q = (d[1] - b[1]) / (d[0] - b[0]) * h; return ((2 * t - 3) * t * t + 1) * b[1] + ((t - 2) * t + 1) * t * m + (3 - 2 * t) * t * t * c[1] + (t - 1) * t * t * q; };

  /* 擺一個姿勢。J 是關節原來的位置；角度都是弧度，手臂的方向以胸口為準，x 正的是往外。回傳每根骨頭的旋轉和位置 */
  function pose(J, o) {
    const palm = J.palm, face = V();
    const R = [], P = [], at = b => P[b] = J[b].clone().sub(J[PARENT[b]]).applyQuaternion(R[PARENT[b]]).add(P[PARENT[b]]);
    const hip = turn(...o.hip), chest = turn(...o.chest), head = turn(...o.head);
    R[0] = hip; P[0] = J[0].clone().add(V(...o.move)); R[1] = hip.clone().slerp(chest, 0.35); R[2] = hip.clone().slerp(chest, 0.7); R[3] = chest; R[4] = chest.clone().slerp(head, 0.5); R[5] = head; for (let b = 1; b < 6; b++) at(b);
    [[6, o.left, 1], [10, o.right, -1]].forEach(([b, a, s]) => { /* 手臂：手肘彎的平面由上臂和前臂決定，手掌再轉 twist */
      const up = J[b + 2].clone().sub(J[b + 1]), fore = J[b + 3].clone().sub(J[b + 2]), dir = v => V(s * v[0], v[1], v[2]).normalize().applyQuaternion(chest), A = dir(a.up), F = dir(a.fore);
      R[b] = turn(0, 0, s * (a.shrug || 0)).premultiply(chest); R[b + 1] = aim(up, fore, A, F); const q = aim(fore, up, F, A); let twist = s * (a.twist || 0);
      if (a.show) { /* 右手掌心轉向眼睛 */ const side = v => v.addScaledVector(F, -v.dot(F)).normalize(), now = side(palm.clone().applyQuaternion(q)), want = side(P[5].clone().add(V(0, 0.08, 0.08)).sub(P[3]).addScaledVector(F, -0.25).add(V(0, 0, -0.15))); twist = Math.atan2(V().crossVectors(now, want).dot(F), now.dot(want)); }
      const spin = k => new THREE.Quaternion().setFromAxisAngle(F, k * twist).multiply(q);
      R[b + 2] = spin(0.45); R[b + 3] = spin(1); if (a.bend) R[b + 3].premultiply(new THREE.Quaternion().setFromAxisAngle(V().crossVectors(A, F).normalize(), a.bend)); for (let i = b; i < b + 4; i++) at(i);
    });
    [[14, o.legL, 1], [18, o.legR, -1]].forEach(([b, l, s]) => { /* 腿：指定腳踝的位置，反過來求膝蓋彎多少 */
      at(b); const thigh = J[b + 1].clone().sub(J[b]), calf = J[b + 2].clone().sub(J[b + 1]), m = thigh.length(), n = calf.length(), to = V(...l.ankle).sub(P[b]), d = Math.min(to.length(), (m + n) * 0.9995), u = to.normalize(), f = V(s * (l.out || 0.06), 0, 1); f.addScaledVector(u, -f.dot(u)).normalize();
      const c = (m * m + d * d - n * n) / (2 * m * d), T = u.clone().multiplyScalar(c).addScaledVector(f, Math.sqrt(Math.max(0, 1 - c * c))), C = u.clone().multiplyScalar(d).addScaledVector(T, -m), z = V(0, 0, 1);
      R[b] = aim(thigh, z, T, f); R[b + 1] = aim(calf, z, C, f); R[b + 2] = turn(-l.pitch, s * (l.yaw || 0), 0); R[b + 3] = turn(-l.toe, s * (l.yaw || 0), 0); for (let i = b + 1; i < b + 4; i++) at(i);
    });
    /* 雨傘握在右手，傘柄指向頭頂上方；手機貼在掌心 */
    const hand = J[13].clone().sub(J[12]).normalize().applyQuaternion(R[13]), grip = P[13].clone().addScaledVector(hand, 0.085), inside = face.copy(palm).applyQuaternion(R[13]).normalize();
    P[22] = grip; R[22] = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(P[5].x * 0.7 + grip.x * 0.3, P[5].y + 0.50, P[5].z + 0.10).sub(grip).normalize());
    P[23] = P[13].clone().addScaledVector(hand, 0.115).addScaledVector(inside, 0.034); R[23] = aim(V(0, 0, 1), V(0, 1, 0), inside, hand); return { R, P };
  }

  /* ---------- 動作 ---------- */
  const rad = Math.PI / 180, LOOSE = { up: [0.13, -1, 0.02], fore: [0.05, -1, 0.34] }, PHONE = { up: [0.13, -1, 0.22], fore: [-0.40, 0.30, 0.92], show: true }, HOLD = { up: [0.20, -1, 0.22], fore: [-0.02, 0.72, 0.78], twist: 0.2 };
  const LIFT = [[0, 20], [0.07, 0], [0.30, 0], [0.46, -14], [0.56, -36], [0.64, -54], [0.72, -44], [0.84, -4], [0.93, 17]]; /* 腳掌翹起的角度：腳跟先著地，最後用腳趾推離地面 */
  const CYCLE = 1.38, OFF = 0.64; /* 一個循環走多遠（公尺）；單腳有多少時間踩在地上 */
  function walking(J, she, p, umbrella) {
    const wide = she ? 0.055 : 0.082, flat = q => 0.368 - CYCLE * q;
    const step = (b, q) => {
      const ya = J[b + 2].y, za = J[b + 2].z, ball = J[b + 3].z - za, s = J[b].x > 0 ? 1 : -1;
      const stand = t => { const a = along(LIFT, t) * rad, [py, pz] = a > 0 ? [0, -0.055] : [0, ball], y = ya - py, z = -pz; return [y * Math.cos(a) + z * Math.sin(a), flat(t) + pz - y * Math.sin(a) + z * Math.cos(a)]; }; /* 踩著的腳：翹起時繞腳跟轉，離地前繞腳掌前端轉 */
      let y, z; if (q <= OFF) [y, z] = stand(q); else { const [y0, z0] = stand(OFF), [y1, z1] = stand(0), [ya1, za1] = stand(OFF - 0.02), T = 1 - OFF, t = (q - OFF) / T, h = (a, b2, m, n) => ((2 * t - 3) * t * t + 1) * a + ((t - 2) * t + 1) * t * m + (3 - 2 * t) * t * t * b2 + (t - 1) * t * t * n; y = h(y0, y1, (y0 - ya1) / 0.02 * T * 0.5, -0.02); z = h(z0, z1, (z0 - za1) / 0.02 * T, -CYCLE * T * 0.5); }
      const a = along(LIFT, q) * rad, free = q > OFF ? Math.min(1, (q - OFF) / 0.14) : a > 0 ? 1 : 0; return { ankle: [s * wide, y, z], pitch: a, toe: a * free, yaw: -0.10 };
    };
    const c = Math.cos(p * 2 * Math.PI), s = Math.sin(p * 2 * Math.PI), sway = she ? 1.25 : 1, swing = (k, up) => { const a = (k * 19 + 1) * rad, e = a + (17 + 9 * Math.max(0, k)) * rad; return { up: [she ? 0.15 : 0.13, -Math.cos(a), Math.sin(a)], fore: [0.02 - 0.06 * Math.max(0, k), -Math.cos(e), Math.sin(e)] }; };
    return pose(J, { move: [0.017 * s, -0.038 - 0.016 * Math.cos(4 * Math.PI * (p - 0.06)), 0], hip: [0.03, -0.085 * c * sway, 0.045 * s * sway], chest: [0.045, 0.09 * c, -0.018 * s], head: [0.02, 0.015 * c, 0], left: swing(-c), right: umbrella ? HOLD : swing(c), legL: step(14, p), legR: step(18, (p + 0.5) % 1) });
  }
  /* 站著：重心在左腳（k = 1）或右腳（k = −1），兩隻腳踩在同樣的地方 */
  function standing(J, she, k, more) {
    const foot = (b, s) => ({ ankle: [s * (she ? 0.088 : 0.115), J[b + 2].y, J[b + 2].z + (s > 0 ? -0.02 : 0.055)], pitch: 0, toe: 0, yaw: s > 0 ? 0.02 : 0.20, out: s > 0 ? 0.10 : 0.34 }), tilt = k * (she ? 0.085 : 0.055);
    return pose(J, Object.assign({ move: [k * (she ? 0.050 : 0.040), -0.016, 0.012], hip: [0, -0.05 * k, tilt], chest: [0.01, 0.03 * k, -tilt * 0.45], head: [0.03, 0, -tilt * 0.2], left: LOOSE, right: LOOSE, legL: foot(14, 1), legR: foot(18, -1) }, more));
  }
  function seated(J, she, more) {
    const foot = (b, s) => ({ ankle: [s * (she ? 0.085 : 0.15), J[b + 2].y, 0.43 + (s > 0 ? 0.05 : -0.03)], pitch: 0, toe: 0, yaw: she ? -0.05 : 0.12, out: she ? 0.02 : 0.30 }), lap = { up: [0.16, -1, 0.34], fore: [-0.22, -0.16, 1], twist: -0.35 };
    return pose(J, Object.assign({ move: [0, -J[0].y + 0.575, 0], hip: [-0.18, 0, 0], chest: [-0.06, 0, 0], head: [0.06, 0, 0], left: lap, right: lap, legL: foot(14, 1), legR: foot(18, -1) }, more));
  }
  /* 一對對的姿勢，站久了會在一對之間慢慢換。newFolk 用名字挑 */
  const POCKET = { up: [0.30, -1, -0.16], fore: [-0.30, -1, 0.42], twist: 0.3 }, CLASP = { up: [0.16, -1, 0.20], fore: [-0.62, -0.36, 0.72], twist: -0.3 };
  const PAIRS = {
    loose: [(J, w) => standing(J, w, 1), (J, w) => standing(J, w, -1)],
    pocket: [(J, w) => standing(J, w, 1, { left: POCKET }), (J, w) => standing(J, w, -1, { left: POCKET, right: { up: [0.14, -1, 0.06], fore: [0, -1, 0.28] } })],
    clasp: [(J, w) => standing(J, w, 1, { left: CLASP, right: CLASP }), (J, w) => standing(J, w, -1, { left: CLASP, right: CLASP })],
    phone: [(J, w) => standing(J, w, 1, { right: PHONE, head: [0.40, -0.10, 0] }), (J, w) => standing(J, w, -1, { right: PHONE, head: [0.36, -0.12, 0.02] })],
    umbrella: [(J, w) => standing(J, w, 1, { right: HOLD }), (J, w) => standing(J, w, -1, { right: HOLD })],
    sit: [(J, w) => seated(J, w), (J, w) => seated(J, w, { chest: [-0.02, 0.07, 0.02], head: [0.05, 0.25, 0] })],
    sitPhone: [(J, w) => seated(J, w, { right: PHONE, chest: [0.06, 0, 0], head: [0.42, -0.08, 0] }), (J, w) => seated(J, w, { right: PHONE, chest: [0.09, 0.02, 0], head: [0.46, -0.10, 0] })]
  }, PAIR = Object.keys(PAIRS), ROWS = WALK * 2 + PAIR.length * 2;

  /* ---------- 模型和貼圖 ---------- */
  const people = [], color = PHOTO.stack('SRGB8_ALPHA8', S, 11), folds = PHOTO.stack('RGBA8', S / 2, 5), moves = new Float32Array(5 * ROWS * BONES * 12);
  const moveMap = new THREE.DataTexture(moves, BONES * 3, 5 * ROWS, THREE.RGBAFormat, THREE.FloatType); moveMap.minFilter = moveMap.magFilter = THREE.NearestFilter; moveMap.needsUpdate = true;
  const tones = []; for (let i = 0; i < 5; i++) tones.push(new THREE.Vector4());
  /* 一個頂點 20 位元組，格式見 conv/folk.js：位置、貼圖座標、法線、三根骨頭和比重、貼圖種類、衣服部位 */
  function unpack(text, no, hair) {
    const raw = atob(text), b = new Uint8Array(raw.length); for (let i = 0; i < b.length; i++) b[i] = raw.charCodeAt(i); const d = new DataView(b.buffer), lods = []; let at = 0;
    for (let l = 0; l < 3; l++) {
      const n = d.getUint32(at, true), m = d.getUint32(at + 4, true); at += 8; const pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), nor = new Int8Array(n * 4), kit = new Uint8Array(n * 4), bit = new Uint8Array(n * 4);
      for (let i = 0; i < n; i++, at += 20) {
        for (let k = 0; k < 3; k++) { pos[i * 3 + k] = d.getUint16(at + k * 2, true) / 65535 * 2.2 - (k === 1 ? 0.1 : 1.1); nor[i * 4 + k] = d.getInt8(at + 10 + k); kit[i * 4 + k] = b[at + 13 + k]; }
        const kind = b[at + 18], u = d.getUint16(at + 6, true) / 65535, v = 1 - d.getUint16(at + 8, true) / 65535; uv[i * 2] = kind === 2 ? (u + hair % 2) / 2 : u; uv[i * 2 + 1] = kind === 2 ? (v + (hair >> 1)) / 2 : v;
        kit[i * 4 + 3] = kind === 2 ? 10 : kind * 5 + no; bit[i * 4] = b[at + 16]; bit[i * 4 + 1] = b[at + 17]; bit[i * 4 + 2] = b[at + 19];
      }
      lods.push(shape(pos, nor, uv, kit, bit, new Uint16Array(b.slice(at, at + m * 2).buffer))); at += m * 2 + (m % 2 ? 2 : 0);
    }
    return lods;
  }
  function shape(pos, nor, uv, kit, bit, index) {
    const g = new THREE.BufferGeometry(), set = (k, a, n, norm) => g.setAttribute(k, new THREE.BufferAttribute(a, n, norm)); set('position', pos, 3); set('normal', nor, 4, true); set('uv', uv, 2); set('kit', kit, 4); set('bit', bit, 4, true); g.setIndex(new THREE.BufferAttribute(index, 1)); g.userData.keep = true; return g;
  }
  /* js/assets/folk-*.js 呼叫 */
  function add(o) {
    const no = people.length, hair = people.filter(p => p.hair).length, J = o.joints.map(v => V(...v)); J.palm = V(...o.palm); people.push({ id: o.id, hair: !!o.hair, she: !!o.she, lods: unpack(o.mesh, no, hair) }); tones[no].set(...o.tone);
    const rows = []; for (const umb of [false, true]) for (let i = 0; i < WALK; i++) rows.push(walking(J, o.she, i / WALK, umb)); for (const k of PAIR) for (const f of PAIRS[k]) rows.push(f(J, o.she));
    rows.forEach(({ R, P }, r) => { for (let b = 0; b < BONES; b++) { const e = new THREE.Matrix4().makeRotationFromQuaternion(R[b]).elements, j = J[b] || V(0, 0, 0), t = P[b].clone().sub(j.clone().applyQuaternion(R[b])), q = ((no * ROWS + r) * BONES + b) * 12; for (let k = 0; k < 3; k++) { moves[q + k * 4] = e[k]; moves[q + k * 4 + 1] = e[4 + k]; moves[q + k * 4 + 2] = e[8 + k]; moves[q + k * 4 + 3] = t.getComponent(k); } } });
    const load = (text, tex, layer, x, y) => PHOTO.wait(PHOTO.unpack(text).then(img => PHOTO.put(tex, layer, img, x, y))); load(o.body, color, no); load(o.head, color, 5 + no); load(o.folds, folds, no); if (o.hair) load(o.hair, color, 10, hair % 2 * S / 2, (hair >> 1) * S / 2);
  }

  /* ---------- 材質 ---------- */
  const MOVE = `
attribute vec4 kit,bit,aAct,aLook;uniform highp sampler2D moveMap;uniform vec4 forestWind;
/* 某一格的姿勢：三根骨頭照比重混合 */
mat3x4 moveAt(int row){mat3x4 M=mat3x4(0.);vec3 w=vec3(bit.xy,1.-bit.x-bit.y);for(int j=0;j<3;j++){if(w[j]<0.006)continue;int b=int(kit[j]+0.5)*3;for(int i=0;i<3;i++)M[i]+=w[j]*texelFetch(moveMap,ivec2(b+i,row),0);}return M;}
/* aAct：步伐、走或停、姿勢（加 16 表示撐傘）、這個人從哪一列開始。aLook.w 是近看 */
void crowdMove(inout vec3 p,inout vec3 n){
  int base=int(aAct.w+0.5);float umb=step(15.5,aAct.z),go=smoothstep(0.,1.,aAct.y),t=forestWind.x,who=aLook.z;mat3x4 M=mat3x4(0.);
  if(go>0.01){float f=fract(aAct.x/6.2831853)*${WALK}.;int r=base+int(umb)*${WALK},a=int(f);if(aLook.w>0.5){float k=f-float(a);M+=go*(1.-k)*moveAt(r+a)+go*k*moveAt(r+(a+1)%${WALK});}else M+=go*moveAt(r+a);}
  if(go<0.99){float s=smoothstep(-0.3,0.3,sin(t*0.19+who*40.));int r=base+${WALK * 2}+int(mod(aAct.z,16.)+0.5)*2;if(s<0.99)M+=(1.-go)*(1.-s)*moveAt(r);if(s>0.01)M+=(1.-go)*s*moveAt(r+1);}
  p=vec4(p,1.)*M;n=normalize(vec4(n,0.)*M);
  /* 站著的人會轉頭看看四周，身體跟著呼吸輕輕晃 */
  float nod=(kit.x==5.?bit.x:kit.x==4.?bit.x*0.5:0.)+(kit.y==5.?bit.y:kit.y==4.?bit.y*0.5:0.),a=nod*0.55*sin(t*0.31+who*9.)*sin(t*0.13+who*5.)*(1.-go*0.7),c=cos(a),s=sin(a);
  p.z+=0.05;p.xz=vec2(p.x*c+p.z*s,p.z*c-p.x*s);p.z-=0.05;n.xz=vec2(n.x*c+n.z*s,n.z*c-n.x*s);p.xz+=(1.-go)*0.006*p.y*vec2(sin(t*0.8+who*30.),sin(t*1.3+who*17.));
}
`;
  const mat = keep(TM({ roughness: 0.85 })), depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  for (const m of [mat, depth]) {
    m.onBeforeCompile = sh => {
      sh.uniforms.moveMap = { value: moveMap }; sh.uniforms.forestWind = forestWind;
      sh.vertexShader = MOVE + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n{vec3 fn=vec3(0.,1.,0.);crowdMove(transformed,fn);' + (m === depth ? 'if(kit.w==10.)transformed=vec3(0.);if(kit.w>10.5)transformed.y-=0.07;' : '') + '}'); /* 髮絲不投影，頭本身會；傘影往下移一點，傘面才不會被自己的影子弄花 */
      if (m === depth) return;
      sh.uniforms.crowdC = { value: color }; sh.uniforms.crowdN = { value: folds }; sh.uniforms.crowdTone = { value: tones };
      const pass = 'varying vec2 vSkinUv;flat varying vec4 vKit,vTone;flat varying vec4 vDye;\n';
      sh.vertexShader = pass + 'uniform vec4 crowdTone[5];\nvec3 dyeOf(float v){float r=floor(v/65536.);v-=r*65536.;float g=floor(v/256.);return pow(vec3(r,g,v-g*256.)/255.,vec3(2.2));}\n' + sh.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n{vec3 fp=position;crowdMove(fp,objectNormal);}')
        .replace('#include <color_vertex>', `#include <color_vertex>
  {float part=floor(bit.z*255.+0.5),want=part==2.?aLook.y:part==1.?aLook.x:-1.;vSkinUv=uv;vKit=vec4(kit.w,part,0.,0.);vTone=crowdTone[int(mod(kit.w,5.)+0.5)];if(part==2.)vTone.x=vTone.y;vDye=want<0.?vec4(0.):vec4(dyeOf(want),1.);if(kit.w>10.5)vDye.rgb=part==1.?dyeOf(aLook.x<0.?3223857.:aLook.x):vec3(0.012);}`);
      sh.fragmentShader = pass + 'uniform highp sampler2DArray crowdC,crowdN;\n' + PHOTO.GLSL + sh.fragmentShader
        .replace('#include <color_fragment>', `#include <color_fragment>
  vec2 cx=dFdx(vSkinUv),cy=dFdy(vSkinUv);bool isHead=vKit.x>4.5&&vKit.x<9.5,isHair=vKit.x>9.5&&vKit.x<10.5,isProp=vKit.x>10.5;float bare=0.;
  if(isProp)diffuseColor.rgb=vDye.rgb;else{
    vec4 pic=texture(crowdC,vec3(vSkinUv,vKit.x));if(isHair&&pic.a<0.42)discard;diffuseColor.rgb=pic.rgb;float l=lumOf(pic.rgb);
    if(isHead)bare=smoothstep(0.05,0.16,l);else if(!isHair){
      /* 換衣服的顏色：太亮的是皮膚和襯衫，太紅的是圍巾，都留著原樣 */
      bare=vKit.y<0.5?1.:0.;float keepIt=max(smoothstep(vTone.z*0.6,vTone.z,l),smoothstep(vTone.w*0.75,vTone.w,pic.r/max(pic.g,0.002)));diffuseColor.rgb=mix(pic.rgb,vDye.rgb*clamp(pow(max(l,0.0006)/vTone.x,0.75),0.30,2.4),vDye.a*(1.-keepIt));
    }
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(lumOf(diffuseColor.rgb)),0.16*bare); /* 皮膚原本偏橘 */
  }`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
  {vec2 e=(vSkinUv-vec2(0.265,0.922))/vec2(0.05,0.06);roughnessFactor=isHair?0.86:isHead?(dot(e,e)<1.?0.16:mix(0.90,0.52,bare)):isProp?0.6:bare>0.5?0.55:vKit.y==3.?0.48:0.90;}`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  if(!isProp&&vKit.x<4.5){vec2 lean=texture(crowdN,vec3(vSkinUv,vKit.x)).xy*2.-1.;normal=photoNormal(normal,-vViewPosition,vec2(cx.x,-cx.y),vec2(cy.x,-cy.y),lean*1.15);}`)
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
  if(isHair||isHead){float dull=isHair?1.:1.-bare;reflectedLight.directSpecular*=1.-0.9*dull;reflectedLight.indirectSpecular*=1.-0.7*dull;} /* 逆光時頭髮不要反出白斑 */
  #if NUM_DIR_LIGHTS > 0
  if(bare>0.){float nl=dot(geometry.normal,directionalLights[0].direction);reflectedLight.directDiffuse+=bare*diffuseColor.rgb*vec3(0.95,0.28,0.16)*directionalLights[0].color*RECIPROCAL_PI*0.20*smoothstep(-0.45,0.1,nl)*(1.-smoothstep(0.1,0.6,nl));}
  #endif`);
    };
    m.customProgramCacheKey = () => 'crowd' + (m === mat);
  }

  /* ---------- 雨傘和手機 ---------- */
  function props() {
    const hold = (list, bone) => { const g = mergeGeometry(list.map(q => q[0])), n = g.attributes.position.count, kit = new Uint8Array(n * 4), bit = new Uint8Array(n * 4); let i = 0; for (const [q, part] of list) for (let k = q.attributes.position.count; k--; i++) { kit[i * 4] = bone; kit[i * 4 + 3] = 11; bit[i * 4] = 255; bit[i * 4 + 2] = part; } const nor = new Int8Array(n * 4); for (let q = 0; q < n; q++) for (let k = 0; k < 3; k++) nor[q * 4 + k] = g.attributes.normal.array[q * 3 + k] * 127; return shape(g.attributes.position.array, nor, new Float32Array(n * 2), kit, bit, g.index.array); };
    /* 把幾個零件接成一個（只要位置、法線和索引） */
    const mergeGeometry = list => { const pos = [], nor = [], index = []; for (const g of list) { const from = pos.length / 3, p = g.attributes.position, q = g.attributes.normal; for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(q.getX(i), q.getY(i), q.getZ(i)); } const m = g.index ? g.index.count : p.count; for (let i = 0; i < m; i++) index.push(from + (g.index ? g.index.array[i] : i)); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nor), 3)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(index), 1)); return g; };
    /* 傘面：八片布在傘骨之間略往內凹，邊緣是弧形；內外各一層 */
    const dome = inside => { const P = [], N = [], I = [], n = 48, m = 7; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const a = i / n * Math.PI * 2, k = j / m, sag = Math.abs(Math.sin(a * 4)), r = 0.56 * Math.sin(k * 1.15) / Math.sin(1.15) * (1 - 0.055 * sag * k), y = 0.95 - 0.30 * (1 - Math.cos(k * 1.15)) / (1 - Math.cos(1.15)) * 0.85 - 0.018 * sag * k * (1 - k) - (inside ? 0.006 : 0); P.push(Math.cos(a) * r, y, Math.sin(a) * r); } for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; I.push(...(inside ? [a, b, a + 1, b, b + 1, a + 1] : [a, a + 1, b, b, a + 1, b + 1])); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setIndex(I); g.computeVertexNormals(); return g; };
    return [hold([[dome(false), 1], [dome(true), 1], [new THREE.CylinderGeometry(0.006, 0.006, 1.02, 8).translate(0, 0.46, 0), 2], [new THREE.CylinderGeometry(0.015, 0.017, 0.13, 12).translate(0, -0.02, 0), 2]], 22), hold([[RB(0.072, 0.15, 0.009, 0.004), 2]], 23)];
  }

  const MAX = 64, NEAR = 9, MID = 27, meshes = [], _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
  const field = geo => {
    const m = new THREE.InstancedMesh(geo, mat, MAX); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.customDepthMaterial = depth; m.count = 0; m.visible = false; for (const k of ['aAct', 'aLook']) geo.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(THREE.DynamicDrawUsage)); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); return m;
  };
  const ready = () => { PHOTO.finish(color); PHOTO.finish(folds); for (const p of people) meshes.push(...p.lods.map(field)); meshes.push(...props().map(field)); };
  /* 每格重新填入看得見的人。far 以外的距離由呼叫的人先濾掉 */
  const count = [];
  const begin = () => { for (let i = 0; i < meshes.length; i++) count[i] = 0; };
  function put(k, f, act, tint) { const i = count[k]; if (i >= MAX) return; count[k]++; const m = meshes[k], a = m.geometry.attributes, r = f.real; m.setMatrixAt(i, _m); a.aAct.setXYZW(i, f.phase, f.go, act, r.who * ROWS); a.aLook.setXYZW(i, tint ? r.umbrella : r.top, r.low, r.seed, k % 3 === 0 || tint ? 1 : 0); }
  function draw(f, d, rain) {
    const r = f.real, lod = d < NEAR ? 0 : d < MID ? 1 : 2, act = PAIR.indexOf(rain ? 'umbrella' : r.pose) + (rain ? 16 : 0), B = people.length * 3; _m.compose(_p.set(f.x, f.y, f.z), _q.setFromAxisAngle(_up, f.ry), _s.setScalar(f.size));
    put(r.who * 3 + lod, f, act); if (rain) put(B, f, act, true); else if (lod < 2 && f.go < 0.5 && /hone/.test(r.pose)) put(B + 1, f, act, true);
  }
  const end = () => meshes.forEach((m, k) => { m.count = count[k]; m.visible = count[k] > 0; if (!count[k]) return; m.instanceMatrix.needsUpdate = true; m.geometry.attributes.aAct.needsUpdate = m.geometry.attributes.aLook.needsUpdate = true; });

  /* 衣服的顏色：−1 是照片原來的樣子 */
  const WEAR = {
    jacket: { top: [-1, 0x6e2f2a, 0x39424f, 0x55603f, 0xa48862, 0x2a2c31, 0x8a8f94, 0x7d4a5c, 0xa9a08d], low: [-1, -1, 0x333a47, 0x23252a, 0x8b8068, 0x6a7178] },
    denim: { top: [-1, 0x2b2d31, 0x6b6f74, 0x5b6344, 0x8c7450, 0x7a3a31, 0x4a5a66], low: [-1, -1, 0x2a2c31, 0x6d6552, 0x4b5058] },
    tweed: { top: [-1, 0x3a3f48, 0x5d4a38, 0x363d49, 0x6b6c5c, 0x77695a], low: [-1, 0x3a352f, 0x4b5058, 0x2c3444] },
    suit: { top: [-1, 0x252a36, 0x33363c, 0x4a4640, 0x2c3a46, 0x55585e], same: true },
    uniform: { top: [-1], low: [-1] }
  }, CAST = [['f007', 'jacket'], ['m007', 'denim'], ['m004', 'tweed'], ['m005', 'suit'], ['m151', 'uniform']];
  /* 一個人的樣子。who 是 CAST 的編號；pose 是姿勢的名字 */
  function look(who, seed, pose) { const r = mulberry32(seed), pick = a => a[Math.floor(r() * a.length)], w = WEAR[CAST[who][1]], top = pick(w.top); return { who, top, low: w.same ? top : pick(w.low), umbrella: pick([0x1f2a3c, 0x7c2622, 0x2d4a3a, 0x24262b, 0x9a7a3c, 0x40618a]), seed: r(), pose }; }
  return { add, ready, begin, draw, end, look, mat, STEP: CYCLE / 2, UNIFORM: 4 };
})();
