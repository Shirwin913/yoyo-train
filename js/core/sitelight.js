/* 大型建築的光影：城堡和發電站離鐵道太遠，跟著火車走的那張陰影圖照不到。這裡替每一處另外畫兩樣東西：
   一、從太陽（夜裡是月亮）看過去的深度圖，用來算日光的影子，太陽移動一點點才重畫；
   二、天光圖：把那一帶切成一格格，算每一格看得到多少天空。庭院、塔腳和岩縫會自然暗下來，只在產生地圖時算一次 */
'use strict';

/* 入夜後打在城堡、發電站和瀑布上的燈有多亮 */
const FLOOD = { value: 0 };

const SITE_LIGHT = (() => {
  const TILE = MOBILE ? 1024 : 2048, SITES = 2, GX = 64, GY = 64, COLS = 8, ROWS = GY / COLS, DIRS = 40, REACH = 1700;
  const slots = [], set = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 2 * REACH), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), flat = new THREE.Camera(), lone = new THREE.Scene(); quad.frustumCulled = false; lone.add(quad);
  const U = { siteDepth: { value: null }, siteSky: { value: null }, siteSun: { value: [0, 1].map(() => new THREE.Matrix4()) }, siteAt: { value: [0, 1].map(() => new THREE.Vector4()) }, siteBox: { value: [0, 1].map(() => new THREE.Vector4()) } };
  let ground = null; /* 遠處的山，只用來投影 */

  /* 只寫入深度的材質；cut 是樹葉的透明度門檻 */
  const plain = map => new THREE.ShaderMaterial({
    side: THREE.DoubleSide, fog: false, polygonOffset: true, polygonOffsetFactor: 1.6, polygonOffsetUnits: 3, uniforms: { map: { value: map || null } }, defines: map ? { LEAF: 1 } : {},
    vertexShader: 'varying vec2 vU;void main(){vU=uv;vec4 p=vec4(position,1.);\n#ifdef USE_INSTANCING\np=instanceMatrix*p;\n#endif\ngl_Position=projectionMatrix*viewMatrix*modelMatrix*p;}',
    fragmentShader: 'uniform sampler2D map;varying vec2 vU;void main(){\n#ifdef LEAF\nif(texture2D(map,vU).a<0.4)discard;\n#endif\ngl_FragColor=vec4(1.);}'
  });
  const solid = plain(), leaves = new Map();

  /* 日光深度圖，兩處並排。比較模式要直接向 WebGL 設定，和 realism.js 的作法一樣 */
  const small = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, format: THREE.RedFormat, generateMipmaps: false }, gl = renderer.getContext();
  const depth = new THREE.DepthTexture(TILE * SITES, TILE, THREE.UnsignedIntType, undefined, undefined, undefined, THREE.LinearFilter, THREE.LinearFilter); depth.needsUpdate = true; renderer.initTexture(depth);
  renderer.state.bindTexture(gl.TEXTURE_2D, renderer.properties.get(depth).__webglTexture); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); renderer.state.unbindTexture();
  const sunRT = new THREE.WebGLRenderTarget(TILE * SITES, TILE, { ...small, depthTexture: depth }); sunRT.scissorTest = true; U.siteDepth.value = depth;

  /* 天光圖：一層層的水平切片拼成一張圖。xyz 是看得到的天空偏向哪邊，w 是看得到多少 */
  const skyRT = [0, 1].map(() => { const t = new THREE.WebGLRenderTarget(GX * COLS, GX * ROWS * SITES, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, type: THREE.HalfFloatType, format: THREE.RGBAFormat, generateMipmaps: false, depthBuffer: false }); t.scissorTest = true; return t; }); U.siteSky.value = skyRT[0].texture;
  const cell = `uniform vec4 at,box;uniform vec2 from;const float G=${GX}.;
    vec3 cellAt(out vec2 tile,out vec2 c){vec2 px=gl_FragCoord.xy-from;tile=floor(px/G);c=px-tile*G;return vec3((c.x/G-0.5)*2.*box.x,((tile.y*${COLS}.+tile.x)+0.5)/${GY}.*box.w+box.z,(c.y/G-0.5)*2.*box.y);}`;
  const full = 'void main(){gl_Position=vec4(position.xy,0.,1.);}', place = { at: { value: null }, box: { value: null }, from: { value: new THREE.Vector2() } };
  const gather = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, vertexShader: full, uniforms: { ...place, map: { value: null }, view: { value: new THREE.Matrix4() }, dir: { value: new THREE.Vector3() } },
    fragmentShader: `${cell}uniform sampler2D map;uniform mat4 view;uniform vec3 dir;void main(){vec2 tile,c;vec3 l=cellAt(tile,c);vec3 p=vec3(at.x+l.x*at.z+l.z*at.w,l.y,at.y-l.x*at.w+l.z*at.z);
      vec3 q=(view*vec4(p,1.)).xyz;float seen=0.;for(int j=0;j<4;j++){vec2 o=(vec2(mod(float(j),2.),floor(float(j)*0.5))-0.5)*0.0045;seen+=step(q.z-0.0002,texture2D(map,q.xy+o).r)*0.25;}gl_FragColor=vec4(dir*seen,seen)/${DIRS}.;}`
  });
  /* 牆裡面的格子完全看不到天空，改用旁邊格子的平均，牆面才不會被染黑 */
  const spread = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, vertexShader: full, uniforms: { ...place, map: { value: null } },
    fragmentShader: `${cell}uniform sampler2D map;vec4 sum;void near(vec2 tile,vec2 c,vec2 step_,float up){c+=step_;float k=tile.y*${COLS}.+tile.x+up;if(min(c.x,c.y)<0.||max(c.x,c.y)>G||k<0.||k>${GY - 1}.)return;vec2 t=vec2(mod(k,${COLS}.),floor(k/${COLS}.));vec4 v=texelFetch(map,ivec2(from+t*G+c),0);if(v.w>0.03)sum+=vec4(v.xyz,1.)*vec4(1.,1.,1.,0.)+vec4(0.,0.,0.,v.w),n+=1.;}
      void main(){vec2 tile,c;cellAt(tile,c);vec4 v=texelFetch(map,ivec2(gl_FragCoord.xy),0);if(v.w<0.03){sum=vec4(0.);n=0.;near(tile,c,vec2(1.,0.),0.);near(tile,c,vec2(-1.,0.),0.);near(tile,c,vec2(0.,1.),0.);near(tile,c,vec2(0.,-1.),0.);near(tile,c,vec2(0.),1.);near(tile,c,vec2(0.),-1.);if(n>0.)v=sum/n;}gl_FragColor=v;}`.replace('vec4 sum;', 'vec4 sum;float n;')
  });
  const lookRT = new THREE.WebGLRenderTarget(1024, 1024, { ...small, depthTexture: new THREE.DepthTexture(1024, 1024, THREE.UnsignedIntType) });

  /* 著色器：siteLight(位置, 法線) 傳回 (日光, 天光)，不在範圍內都是 1 */
  const head = 'uniform highp sampler2DShadow siteDepth;uniform sampler2D siteSky;uniform mat4 siteSun[2];uniform vec4 siteAt[2],siteBox[2];\n';
  const GLSL = head + `
  void oneSite(int i, vec3 p, vec3 n, inout vec2 r) {
    vec3 q = (siteSun[i] * vec4(p + n * 0.16, 1.0)).xyz; vec2 e = abs(q.xy - 0.5);
    if (max(e.x, e.y) < 0.497 && q.z > 0.0 && q.z < 1.0) {
      float sum = 0.0; vec2 dir = vec2(0.86, 0.51), at = vec2((q.x + float(i)) * 0.5, q.y);
      for (int j = 0; j < 10; j++) { sum += textureLod(siteDepth, vec3(at + dir * sqrt((float(j) + 0.5) / 10.0) * ${(2.4 / TILE).toFixed(7)} * vec2(0.5, 1.0), q.z), 0.0); dir = mat2(-0.73737, 0.67549, -0.67549, -0.73737) * dir; }
      r.x *= mix(sum * 0.1, 1.0, smoothstep(0.44, 0.497, max(e.x, e.y))); /* 範圍的邊緣慢慢淡掉 */
    }
    vec3 o = p + n * 2.0; vec2 d = o.xz - siteAt[i].xy; vec3 u = vec3((d.x * siteAt[i].z - d.y * siteAt[i].w) / siteBox[i].x * 0.5 + 0.5, (o.y - siteBox[i].z) / siteBox[i].w, (d.x * siteAt[i].w + d.y * siteAt[i].z) / siteBox[i].y * 0.5 + 0.5);
    float rim = max(max(abs(u.x - 0.5), abs(u.z - 0.5)), u.y - 0.5);
    if (rim < 0.5 && u.y > 0.0) {
      float y = clamp(u.y * ${GY}.0 - 0.5, 0.0, ${GY - 1}.0 - 0.001), k = floor(y); vec2 c = clamp(u.xz * ${GX}.0, 0.5, ${GX}.0 - 0.5) + vec2(0.0, float(i) * ${GX * ROWS}.0), px = 1.0 / vec2(${GX * COLS}.0, ${GX * ROWS * SITES}.0);
      vec4 s = mix(textureLod(siteSky, (c + ${GX}.0 * vec2(mod(k, ${COLS}.0), floor(k / ${COLS}.0))) * px, 0.0), textureLod(siteSky, (c + ${GX}.0 * vec2(mod(k + 1.0, ${COLS}.0), floor((k + 1.0) / ${COLS}.0))) * px, 0.0), y - k);
      float sky = clamp((0.25 * s.w + 0.5 * dot(s.xyz, n) + 0.03) / (0.28 + 0.25 * n.y), 0.0, 1.0); r.y *= mix(sky, 1.0, smoothstep(0.40, 0.5, rim));
    }
  }
  vec2 siteLight(vec3 p, vec3 n) { vec2 r = vec2(1.0); if (siteBox[0].x > 1.0) oneSite(0, p, n, r); if (siteBox[1].x > 1.0) oneSite(1, p, n, r); return r; }\n`;
  /* 遠處的樹用的簡單版本，只取樣一次。往太陽的方向退幾公尺，樹才不會被自己擋住。
     這種帶比較的深度圖不能在頂點著色器裡讀，有些顯示卡會當掉 */
  const SHADE = head + `float siteShade(vec3 p){float r=1.;for(int i=0;i<2;i++){if(siteBox[i].x<1.)continue;vec3 q=(siteSun[i]*vec4(p,1.)).xyz;if(max(abs(q.x-0.5),abs(q.y-0.5))<0.497&&q.z>0.&&q.z<1.)r*=0.12+0.88*textureLod(siteDepth,vec3((q.x+float(i))*0.5,q.y,q.z-${(7 / (2 * REACH)).toFixed(6)}),0.);}return r;}\n`;
  /* 把光影乘進材質。point、normal 是世界座標的位置和法線 */
  function apply(sh, point, normal) {
    Object.assign(sh.uniforms, U);
    sh.fragmentShader = GLSL + sh.fragmentShader.replace('#include <aomap_fragment>', `#include <aomap_fragment>
      vec2 siteIn = siteLight(${point}, normalize(${normal}));
      reflectedLight.directDiffuse *= siteIn.x; reflectedLight.directSpecular *= siteIn.x;
      reflectedLight.indirectDiffuse *= mix(vec3(0.20, 0.165, 0.135), vec3(1.0), siteIn.y); reflectedLight.indirectSpecular *= 0.12 + 0.88 * siteIn.y;`);
  }

  /* 每張地圖重來 */
  function reset() { for (const s of slots) { set.remove(s.near, s.more); } slots.length = 0; if (ground) { set.remove(ground); ground.geometry.dispose(); ground = null; } for (const b of U.siteBox.value) b.set(0, 0, 0, 0); }
  /* C 是建築的座標系；box 是 [半寬, 半深, 底, 高]，底是相對 C.y 的高度；near 是要投影的模型，more 只投日光的影子 */
  function add(C, box, near, more) {
    if (slots.length >= SITES) return; const i = slots.length, s = { i, C, near: new THREE.Group(), more: new THREE.Group(), sun: new THREE.Vector3(), mid: new THREE.Vector3(...[C.at(0, box[4] || 0)].flatMap(p => [p[0], C.y + box[2] + box[3] / 2, p[1]])), box }; slots.push(s); set.add(s.near, s.more); s.near.visible = s.more.visible = false;
    U.siteAt.value[i].set(s.mid.x, s.mid.z, Math.cos(C.ry), Math.sin(C.ry)); U.siteBox.value[i].set(box[0], box[1], C.y + box[2], box[3]);
    for (const m of near) if (m) s.near.add(stand(m, solid)); for (const m of more) if (m) s.more.add(stand(m, solid));
  }
  /* 替身：和原本的模型共用頂點，只換材質 */
  function stand(m, mat) { const q = m.isInstancedMesh ? new THREE.InstancedMesh(m.geometry, mat, 0) : new THREE.Mesh(m.geometry, mat); if (m.isInstancedMesh) { q.instanceMatrix = m.instanceMatrix; q.count = m.count; } q.matrixAutoUpdate = false; return q; }
  /* 附近的樹也要投影 */
  function trees() { for (const s of slots) for (const [c, m] of TREE_LOD) { const b = m.geometry.boundingSphere; if (Math.hypot(c.x - s.mid.x, c.z - s.mid.z) > Math.hypot(s.box[0], s.box[1]) + b.radius) continue; const map = m.material.map || null; if (!leaves.has(map)) leaves.set(map, map ? plain(map) : solid); s.more.add(stand(m, leaves.get(map))); } }
  /* 遠山只要粗略的輪廓：每三格取一點，高度取附近最低的，才不會在山谷裡高出真正的山壁、投下假的影子 */
  function mountains() {
    const G = GROUND, w = G.seg + 1, n = Math.floor(G.seg / 3) + 1, P = new Float32Array(n * n * 3), I = [];
    for (let j = 0, q = 0; j < n; j++) for (let i = 0; i < n; i++, q++) {
      const k = (j * w + i) * 9; let low = 1e9; for (let b = Math.max(0, j * 3 - 3); b <= Math.min(G.seg, j * 3 + 3); b++) for (let a = Math.max(0, i * 3 - 3); a <= Math.min(G.seg, i * 3 + 3); a++) low = Math.min(low, G.y[(b * w + a) * 3 + 1]);
      P[q * 3] = G.y[k]; P[q * 3 + 1] = low - 2; P[q * 3 + 2] = G.y[k + 2]; if (i && j) I.push(q, q - 1, q - n, q - 1, q - n - 1, q - n);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(I); ground = new THREE.Mesh(g, solid); ground.frustumCulled = false; set.add(ground);
  }

  const X = new THREE.Vector3(), Y = new THREE.Vector3(), v = new THREE.Vector3(), HALF = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  /* 從 dir 的方向看這塊地：正交鏡頭剛好框住整個範圍。out 收下世界座標換成圖上位置的矩陣 */
  function aim(s, dir, out) {
    cam.position.copy(s.mid).addScaledVector(dir, REACH); cam.up.set(0, 1, 0); if (Math.abs(dir.y) > 0.98) cam.up.set(0, 0, 1); cam.lookAt(s.mid); cam.updateMatrixWorld(); X.setFromMatrixColumn(cam.matrixWorld, 0); Y.setFromMatrixColumn(cam.matrixWorld, 1);
    const [hx, hz, , h] = s.box, c = Math.cos(s.C.ry), n = Math.sin(s.C.ry); let a = 0, b = 0; for (const i of [-1, 1]) for (const j of [-1, 1]) for (const k of [-1, 1]) { v.set(i * hx * c + j * hz * n, k * h / 2, -i * hx * n + j * hz * c); a = Math.max(a, Math.abs(v.dot(X))); b = Math.max(b, Math.abs(v.dot(Y))); }
    cam.left = -a; cam.right = a; cam.top = b; cam.bottom = -b; cam.updateProjectionMatrix(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); out.multiplyMatrices(HALF, cam.projectionMatrix).multiply(cam.matrixWorldInverse);
  }
  const _old = new THREE.Color();
  function guarded(f) { const rt = renderer.getRenderTarget(), a = renderer.getClearAlpha(), auto = renderer.autoClear; renderer.getClearColor(_old); renderer.setClearColor(0x000000, 0); f(); renderer.setRenderTarget(rt); renderer.setClearColor(_old, a); renderer.autoClear = auto; }
  const show = (s, more) => { for (const o of slots) { o.near.visible = o === s; o.more.visible = o === s && more; } if (ground) ground.visible = more; };
  const draw = (mat, rt) => { quad.material = mat; renderer.setRenderTarget(rt); renderer.render(lone, flat); };
  let stale = false; /* 天光還沒算 */
  /* 產生地圖的最後把山和樹也放進來，天光等到要畫第一格的時候才算 */
  function bake() { if (slots.length) { mountains(); trees(); stale = true; } }
  /* 讓 shaders.js 先知道這裡會用到哪些著色器 */
  function rehearse() { if (slots.length) guarded(() => { show(slots[0], true); renderer.setRenderTarget(sunRT); renderer.render(set, cam); draw(gather, skyRT[0]); draw(spread, skyRT[1]); }); }
  /* 算天光：從 40 個方向各拍一張深度圖，累加每一格看得到的天空 */
  function skylight() {
    guarded(() => {
      const dir = new THREE.Vector3();
      for (const s of slots) {
        show(s, false); const y = s.i * GX * ROWS; for (const t of skyRT) { t.viewport.set(0, y, GX * COLS, GX * ROWS); t.scissor.copy(t.viewport); } place.at.value = U.siteAt.value[s.i]; place.box.value = U.siteBox.value[s.i]; place.from.value.set(0, y); renderer.setRenderTarget(skyRT[0]); renderer.clear();
        for (let k = 0; k < DIRS; k++) { const h = (k + 0.5) / DIRS, a = k * 2.39996; dir.set(Math.cos(a) * Math.sqrt(1 - h * h), h, Math.sin(a) * Math.sqrt(1 - h * h)); aim(s, dir, gather.uniforms.view.value); renderer.autoClear = true; renderer.setRenderTarget(lookRT); renderer.render(set, cam); renderer.autoClear = false; gather.uniforms.map.value = lookRT.depthTexture; gather.uniforms.dir.value.copy(dir); draw(gather, skyRT[0]); }
        for (const [a, b] of [[0, 1], [1, 0]]) { spread.uniforms.map.value = skyRT[a].texture; draw(spread, skyRT[b]); } s.sun.set(0, 0, 0);
      }
    });
  }
  /* 每一格畫面呼叫：太陽移動得夠多才重畫影子，一次最多畫一處。離得遠的可以久一點再畫 */
  const sunNow = new THREE.Vector3();
  function update() {
    if (!slots.length) return; if (stale) { stale = false; skylight(); } sunNow.copy(sunDir); if (sunNow.y < 0) sunNow.negate(); let worst = null, most = 1;
    for (const s of slots) { const d = s.mid.distanceTo(camera.position), limit = d < 450 ? 0.0035 : d < 900 ? 0.01 : 0.03, off = s.sun.lengthSq() ? s.sun.distanceTo(sunNow) / limit : 1e6; if (off > most) { most = off; worst = s; } }
    if (!worst) return; const s = worst; s.sun.copy(sunNow); guarded(() => { show(s, true); aim(s, sunNow, U.siteSun.value[s.i]); sunRT.viewport.set(s.i * TILE, 0, TILE, TILE); sunRT.scissor.copy(sunRT.viewport); renderer.autoClear = true; renderer.setRenderTarget(sunRT); renderer.render(set, cam); });
  }
  return { reset, add, bake, rehearse, update, apply, SHADE, U };
})();
