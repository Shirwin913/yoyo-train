/* 水面：即時倒影、依水深變色、岸邊泡沫 */
'use strict';

const WATER = (() => {
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const vc = new THREE.PerspectiveCamera(), texM = new THREE.Matrix4();
  const mat = keep(new THREE.ShaderMaterial({
    transparent: true, depthWrite: true,
    uniforms: { tRef: { value: rt.texture }, texM: { value: texM }, nMap: { value: WATER_TEX }, t: { value: 0 }, useRef: { value: 1 }, rain: { value: 0 },
      sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color() }, sky: { value: new THREE.Color() }, light: { value: 1 },
      fogColor: { value: new THREE.Color() }, fogNear: { value: 1 }, fogFar: { value: 1000 } },
    vertexShader: `
attribute float aDepth; uniform mat4 texM; varying vec3 vW; varying vec4 vR; varying float vD, vZ;
void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vR = texM * w; vD = aDepth; vec4 m = viewMatrix * w; vZ = -m.z; gl_Position = projectionMatrix * m; }`,
    fragmentShader: `
uniform sampler2D tRef, nMap; uniform float t, useRef, rain, light, fogNear, fogFar; uniform vec3 sunDir, sunCol, sky, fogColor;
varying vec3 vW; varying vec4 vR; varying float vD, vZ;
vec2 N(vec2 p){ return texture2D(nMap, p).xy * 2.0 - 1.0; }
void main(){
  vec2 p = vW.xz;
  vec2 n = N(p * 0.021 + t * vec2(0.006, 0.004)) * 0.9 + N(p.yx * 0.057 - t * vec2(0.011, 0.007)) * 0.7 + N(p * 0.19 + t * vec2(0.03, -0.022)) * (0.45 + rain * 0.9);
  n *= (0.16 + rain * 0.08) * mix(1.0, 0.35, smoothstep(40.0, 500.0, vZ));
  vec3 nn = normalize(vec3(n.x, 1.0, n.y));
  vec3 V = normalize(cameraPosition - vW);
  float F = 0.02 + 0.98 * pow(1.0 - max(dot(nn, V), 0.0), 5.0);
  vec2 uv = vR.xy / vR.w + n * vec2(0.22, 0.30) / (1.0 + vZ * 0.01);
  vec3 ref = useRef > 0.5 ? texture2D(tRef, clamp(uv, 0.002, 0.998)).rgb : sky;
  float depth = max(vD, 0.0), path = depth / max(V.y, 0.25);
  vec3 body = mix(vec3(0.030, 0.085, 0.075), vec3(0.006, 0.030, 0.040), 1.0 - exp(-depth * 0.35)) * light;
  float a = 1.0 - exp(-path * 0.55);
  vec3 H = normalize(sunDir + V);
  vec3 spec = sunCol * pow(max(dot(nn, H), 0.0), 900.0) * 9.0;
  float fn = N(p * 0.23 + t * 0.02).x + N(p * 0.61 - t * 0.03).y;
  float foam = smoothstep(0.55, 0.05, vD + fn * 0.30) * smoothstep(-0.2, 0.7, fn + 0.25) * 0.5;
  vec3 c = mix(body, ref, F) + spec;
  float alpha = clamp(a + F, 0.0, 1.0);
  c = mix(c, vec3(0.75) * light, foam); alpha = max(alpha, foam);
  float fd = max(vZ - fogNear * 0.35, 0.0) / fogFar, ff = 1.0 - exp(-pow(fd * 1.5, 1.5));
  gl_FragColor = vec4(mix(c, fogColor, ff), mix(alpha, 1.0, ff));
}` }));
  let mesh = null, tiles = [], ground = null;
  const dir = new THREE.Vector3(), up = new THREE.Vector3(), plane = new THREE.Plane(), cp = new THREE.Vector4(), qv = new THREE.Vector4();

  /* 用和地形相同的格子建水面，這樣每一點的水深都準確，岸邊才接得起來 */
  function build(terrainGeo, seg) {
    const src = ground = terrainGeo.attributes.position, n = src.count, pos = new Float32Array(n * 3), dep = new Float32Array(n), idx = [];
    for (let i = 0; i < n; i++) { pos[i * 3] = src.getX(i); pos[i * 3 + 1] = waterY; pos[i * 3 + 2] = src.getZ(i); dep[i] = waterY - src.getY(i); }
    const w = seg + 1, T = 20, boxes = new Map();
    for (let y = 0; y < seg; y++) for (let x = 0; x < seg; x++) {
      const a = y * w + x, b = a + w, c = b + 1, d = a + 1;
      if (Math.max(dep[a], dep[b], dep[c], dep[d]) > -0.5) {
        idx.push(a, b, d, b, c, d);
        const k = Math.floor(y / T) * 1000 + Math.floor(x / T);
        if (!boxes.has(k)) boxes.set(k, new THREE.Box3());
        for (const q of [a, c]) boxes.get(k).expandByPoint(dir.set(pos[q * 3], waterY, pos[q * 3 + 2]));
      }
    }
    tiles = [...boxes.values()];
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aDepth', new THREE.BufferAttribute(dep, 1)); g.setIndex(idx);
    mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = -1; world.add(mesh);
    mesh.onBeforeRender = (r, s, cam) => { if (cam === camera && !look.wait) { gl.beginQuery(gl.ANY_SAMPLES_PASSED, look.q); look.on = true; } };
    mesh.onAfterRender = () => { if (look.on) { gl.endQuery(gl.ANY_SAMPLES_PASSED); look.on = false; look.wait = true; } };
  }
  /* 水面常常整片被山或房子擋住。畫水面時順便請顯示卡看有沒有任何一點露出來，下一格讀結果，沒有就不算倒影 */
  const gl = renderer.getContext(), look = { q: gl.createQuery(), on: false, wait: false, seen: true };
  function peek() { if (look.wait && gl.getQueryParameter(look.q, gl.QUERY_RESULT_AVAILABLE)) { look.seen = !!gl.getQueryParameter(look.q, gl.QUERY_RESULT); look.wait = false; } return look.seen; }

  /* 地形改過之後，重新量這些格點的水深 */
  function sound(cells) { const dep = mesh.geometry.attributes.aDepth; for (const i of cells) dep.array[i] = waterY - ground.getY(i); dep.needsUpdate = true; }

  /* 700 公尺內看得到水面才需要算倒影 */
  const inView = () => tiles.some(b => b.distanceToPoint(camera.position) < 700 && VIEW.intersectsBox(b));

  const last = { w: 0, at: new THREE.Vector3(), turn: new THREE.Quaternion(), fov: 0 };
  /* 遠處只有山、林子、城堡和發電站的倒影看得出來，其他東西超過 300 公尺就略過 */
  function tooFar(o) { const m = o.material, b = o.geometry && o.geometry.boundingSphere; return b && !o.position.lengthSq() && m !== terrMatRef && m !== forestMat && m !== castleMat && m !== hydroMat && o !== mesh && b.center.distanceTo(camera.position) - b.radius > 300; }
  /* 把攝影機鏡射到水面下再畫一次場景，得到倒影 */
  function renderReflection(on) {
    if (!mesh) return;
    const need = on && peek() && inView();
    mat.uniforms.useRef.value = need ? 1 : 0;
    if (!need) { last.w = 0; return; }
    /* 倒影隔一格才重畫。取樣時用的是畫那一格的鏡頭位置，所以不會錯開；鏡頭突然轉動或移動就馬上重畫 */
    if (last.w && last.at.distanceToSquared(camera.position) < 1 && Math.abs(last.turn.dot(camera.quaternion)) > 0.9998 && last.fov === camera.fov) { last.w = 0; return; }
    last.w = 1; last.at.copy(camera.position); last.turn.copy(camera.quaternion); last.fov = camera.fov;
    const small = [...TRACK_LOD, ...SMALL_LOD, ...nearFoliage, ...GR.meshes.map(m => [0, m]), ...world.children.filter(tooFar).map(m => [0, m])].filter(e => e[1] && e[1].visible); /* 倒影裡看不出道碴與草 */
    for (const e of small) e[1].visible = false;
    drawReflection();
    for (const e of small) e[1].visible = true;
  }
  function drawReflection() {
    if (camera.position.y <= waterY) return;
    camera.getWorldDirection(dir); up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    vc.position.set(camera.position.x, 2 * waterY - camera.position.y, camera.position.z);
    vc.up.set(up.x, -up.y, up.z);
    vc.lookAt(vc.position.x + dir.x, vc.position.y - dir.y, vc.position.z + dir.z);
    vc.near = camera.near; vc.far = camera.far; vc.updateMatrixWorld();
    vc.matrixWorldInverse.copy(vc.matrixWorld).invert();
    vc.projectionMatrix.copy(camera.projectionMatrix);
    texM.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(vc.projectionMatrix).multiply(vc.matrixWorldInverse);
    /* 斜切近平面：水面以下的東西不會跑進倒影 */
    plane.normal.set(0, 1, 0); plane.constant = -waterY + 0.05; plane.applyMatrix4(vc.matrixWorldInverse);
    cp.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const P = vc.projectionMatrix.elements;
    qv.set((Math.sign(cp.x) + P[8]) / P[0], (Math.sign(cp.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]);
    cp.multiplyScalar(2 / cp.dot(qv));
    P[2] = cp.x; P[6] = cp.y; P[10] = cp.z + 1; P[14] = cp.w;
    const hidden = [mesh, rain].filter(o => o && o.visible);
    hidden.forEach(o => o.visible = false);
    renderer.setRenderTarget(rt); renderer.render(scene, vc);
    hidden.forEach(o => o.visible = true);
  }
  return { build, sound, renderReflection, mat, resize: (w, h) => rt.setSize(w, h) };
})();

const buildWater = WATER.build;
