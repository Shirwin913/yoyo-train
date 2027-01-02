/* 著色器平行編譯。three.js 會等一個編完才送下一個，第一次打開遊戲要在這裡等十幾秒。
   這裡先空跑幾格：不畫任何東西，只把需要的著色器送出去，讓瀏覽器同時編譯。產生地圖的途中就先送，地圖做好時大多已經編好 */
'use strict';

const SHADERS = (() => {
  const gl = renderer.getContext(), X = gl.getExtension('KHR_parallel_shader_compile');
  const none = { seq: [], map: {}, setValue() {}, setOptional() {} }, blank = new THREE.BufferGeometry(); blank.setIndex([]); blank.setAttribute('color', new THREE.BufferAttribute(new Float32Array(3), 3)); /* 花草樹木都有頂點顏色 */
  const sent = [], used = new Set(); /* 送出去的著色器，和用到它們的材質 */
  const waiting = []; /* 等第一格畫面好了才要做的事 */
  let finished = !X; /* 都編好了，或瀏覽器不支援同時編譯 */

  /* 空跑一格，收集還沒送過的著色器。three.js 一問結果就會卡住等編譯，所以先給空的答案，都編好了才還原 */
  function collect() {
    const { info, properties, state, debug } = renderer, F = THREE.Frustum.prototype, seen = new Set(), idle = scene.children.filter(o => (o.isInstancedMesh || o.isSprite) && !o.visible);
    const was = { direct: renderer.renderBufferDirect, get: properties.get, use: state.useProgram, check: debug.checkShaderErrors, sees: F.intersectsObject, spots: F.intersectsSprite };
    for (const m of used) if (!m.isMeshDepthMaterial) properties.get(m).__version = -1; /* 上次送出之後，做法可能又改了 */
    for (const o of idle) o.visible = true; /* 行人、汽車和煙霧平常藏著，要用才出現 */
    info.programs.push = p => { sent.push([p, p.getUniforms, p.getAttributes]); p.getUniforms = () => none; p.getAttributes = () => ({}); return Array.prototype.push.call(info.programs, p); };
    renderer.renderBufferDirect = (cam, set, geo, mat, obj, group) => was.direct(cam, set, blank, mat, obj, group);
    properties.get = o => { if (o.isMaterial) used.add(o); return was.get(o); };
    state.useProgram = () => false; debug.checkShaderErrors = false;
    /* 不管鏡頭看不看得到都算，但同一種材質、同一種畫法只要一個物件 */
    F.intersectsObject = F.intersectsSprite = o => {
      const rt = renderer.getRenderTarget(), key = [rt ? rt.texture.uuid : '', [o.material].flat().map(m => m.uuid), o.isInstancedMesh, !!o.instanceColor, o.receiveShadow, o.customDepthMaterial ? o.customDepthMaterial.uuid : ''].join();
      return !seen.has(key) && !!seen.add(key);
    };
    try { SITE_LIGHT.rehearse(); POST.render(); } finally { delete info.programs.push; renderer.renderBufferDirect = was.direct; properties.get = was.get; state.useProgram = was.use; debug.checkShaderErrors = was.check; F.intersectsObject = was.sees; F.intersectsSprite = was.spots; for (const o of idle) o.visible = false; }
    gl.flush(); /* 立刻交給瀏覽器，不必等這一段程式跑完 */
  }
  /* 產生地圖的途中呼叫：先送目前場景用到的。這時頂點也會傳給顯示卡，之後再改的話要設 needsUpdate，不然畫面上還是舊的。coming 是等一下才會種下去的花草樹木，每一項是 [材質, 陰影用的材質] */
  function ahead(coming = []) {
    if (finished) return; applyEnv(); updEnv(0);
    const g = new THREE.Group(); for (const [mat, depth] of coming) { const m = new THREE.InstancedMesh(blank, mat, 1); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(3), 3); m.castShadow = m.receiveShadow = true; if (depth) m.customDepthMaterial = depth; g.add(m); }
    scene.add(g); collect(); scene.remove(g);
  }
  let asked = false;
  /* 可以開始畫了嗎？第一次呼叫會把剩下的著色器送出去 */
  function ready() {
    if (!finished && !answered()) return false;
    while (waiting.length) setTimeout(waiting.shift(), 0);
    return true;
  }
  function answered() {
    if (!asked) { asked = true; collect(); }
    if (!sent.every(([p]) => gl.getProgramParameter(p.program, X.COMPLETION_STATUS_KHR))) return false;
    for (const [p, u, a] of sent) { p.getUniforms = u; p.getAttributes = a; if (!gl.getProgramParameter(p.program, gl.LINK_STATUS)) p.diagnostics = { runnable: false, programLog: gl.getProgramInfoLog(p.program) }; }
    for (const m of used) { const own = renderer.properties.get(m); if (own.currentProgram) own.uniformsList = own.currentProgram.getUniforms().seq.filter(u => u.id in own.uniforms); } /* 換成真正的答案 */
    sent.length = 0; used.clear(); return finished = true;
  }
  return { ahead, ready, later: f => waiting.push(f), get done() { return finished && !waiting.length; } };
})();
