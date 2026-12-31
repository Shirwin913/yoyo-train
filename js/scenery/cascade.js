/* 會動的水：瀑布一股股的水流、落水處翻滾的白沫、往上飄的水霧。
   水流的形狀由 world/falls.js 順著岩壁算出來，這裡只管看起來的樣子 */
'use strict';

const FLOW_T = { value: 0 };
/* 水花貼圖：R 是細長的水絲，G 是短而粗的水團，B 是柔和的雲狀雜訊。四邊都接得起來 */
const flowTex = (() => {
  const S = 512, r = mulberry32(318), wrap = v => ((v % S) + S) % S;
  const strands = (n, long, wide) => {
    const M = new Float32Array(S * S);
    for (let i = 0; i < n; i++) {
      const x = r() * S, y = Math.floor(r() * S), l = long * (0.35 + 1.6 * r() * r()), w = wide * (0.4 + 1.5 * r() * r()), a = 0.25 + 0.75 * r(), bend = (r() - 0.5) * 0.09, turn = r() * 6.28, reach = Math.ceil(w * 1.8);
      for (let k = 0; k < l; k++) { const u = k / l, e = Math.sin(u * Math.PI) ** 0.7 * a, c = x + bend * k + Math.sin(u * 5 + turn) * w * 0.7, row = wrap(y + k) * S; for (let q = -reach; q <= reach; q++) { const X = Math.floor(c + q), d = (X - c) / w, j = row + wrap(X); M[j] = Math.max(M[j], e * Math.exp(-2 * d * d)); } }
    }
    return M;
  };
  const t = texFrom(S, strands(1500, 64, 2.7), strands(640, 30, 8), tileNoise(S, 6, 5, 77)); t.anisotropy = 8; return t;
})();

/* 水流。flow 是（橫向幾公尺, 流了幾秒）；aWater 是（橫向位置 -1~1, 被岩石頂薄了多少, 第幾層＋發電站的瀑布加 8, 透明度） */
const flowMat = keep(TM({ transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 0.55 }));
flowMat.onBeforeCompile = sh => {
  Object.assign(sh.uniforms, { flowTex: { value: flowTex }, flowT: FLOW_T, floodLit: FLOOD, waterLine: { value: waterY } });
  sh.vertexShader = 'attribute vec2 flow; attribute vec4 aWater; varying vec2 vFl; varying vec4 vWt; varying vec3 vFp, vFn;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvFl = flow; vWt = aWater; vFp = (modelMatrix * vec4(position, 1.0)).xyz; vFn = mat3(modelMatrix) * normal;');
  sh.fragmentShader = 'uniform sampler2D flowTex; uniform float flowT, floodLit, waterLine; varying vec2 vFl; varying vec4 vWt; varying vec3 vFp, vFn;\n' + sh.fragmentShader
    .replace('#include <color_fragment>', `
      float site = step(7.5, vWt.z), ph = vWt.z - 8.0 * site, fall = flowT * (1.0 + 0.13 * ph);
      vec2 qa = vec2(vFl.x / 11.0 + ph * 0.37, (vFl.y - fall) * 0.30), qb = vec2(vFl.x / 4.6 + ph * 0.71 + 0.31, (vFl.y - fall * 1.06) * 0.72);
      float fineA = texture2D(flowTex, qa).r, lumpA = texture2D(flowTex, qb).g, big = texture2D(flowTex, vec2(vFl.x / 31.0 + ph * 0.23, (vFl.y - fall * 0.9) * 0.10)).b;
      float lumpB = texture2D(flowTex, vec2(vFl.x / 15.0 + ph * 0.53 + 0.17, (vFl.y - fall * 0.97) * 0.24)).g, body = fineA * 0.34 + lumpA * 0.34 + lumpB * 0.34, rim = abs(vWt.x);
      float need = 0.62 * pow(rim, 4.0) + 0.75 * vWt.y + (0.5 - big) * 0.95 - 0.10;
      float cover = smoothstep(need, need + 0.42, body);
      diffuseColor.rgb = mix(vec3(0.27, 0.36, 0.40), vec3(0.84, 0.88, 0.89), smoothstep(0.06, 0.70, body + 0.30 * (big - 0.5)));
      diffuseColor.a *= cover * vWt.w * (1.0 - smoothstep(0.93, 1.0, rim));`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 side = normalize(cross(vFn, vec3(0.0, 1.0, 0.001))); float d = texture2D(flowTex, qa + vec2(0.006, 0.0)).r - fineA + texture2D(flowTex, qb + vec2(0.010, 0.0)).g - lumpA; normal = normalize((viewMatrix * vec4(normalize(vFn) + side * d * 0.9, 0.0)).xyz); }`)
    /* 水會透光：太陽在背後時也是亮的 */
    .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
        reflectedLight.directDiffuse = reflectedLight.directDiffuse * 0.72 + directionalLights[0].color * diffuseColor.rgb * 0.26;
      #endif`)
    .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += diffuseColor.rgb * floodLit * (vec3(0.035, 0.05, 0.07) + site * vec3(0.42, 0.62, 0.85) * (0.20 + 0.80 * exp(-max(vFp.y - waterLine, 0.0) / 26.0)));`);
  SITE_LIGHT.apply(sh, 'vFp', 'vFn');
};
flowMat.customProgramCacheKey = () => 'flow';
/* 小小一道垂直的水，掛在水槽的末端 */
function spout(w, h) { const g = new THREE.PlaneGeometry(w, h), f = g.attributes.uv; g.setAttribute('flow', new THREE.Float32BufferAttribute(range(0, f.count - 1, 1).flatMap(i => [f.getX(i) * w * 5, (1 - f.getY(i)) * 0.5]), 2)); return g; }

/* 水面上的白沫：順著 aFoam.xy 的方向漂開，aFoam.z 是有多濃 */
const foamMat = keep(TM({ transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 0.75, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
foamMat.onBeforeCompile = sh => {
  Object.assign(sh.uniforms, { flowTex: { value: flowTex }, flowT: FLOW_T, floodLit: FLOOD });
  sh.vertexShader = 'attribute vec3 aFoam; varying vec3 vFo, vFp;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvFo = aFoam; vFp = (modelMatrix * vec4(position, 1.0)).xyz;');
  sh.fragmentShader = `uniform sampler2D flowTex; uniform float flowT, floodLit; varying vec3 vFo, vFp;
    float lace(vec2 p) { float a = texture2D(flowTex, p / 17.0).b, b = texture2D(flowTex, p.yx / 7.1 + 0.3).b; return 0.55 * (1.0 - min(abs(a - 0.5) * 5.0, 1.0)) + 0.55 * b + 0.25 * (a - 0.5); }
  ` + sh.fragmentShader.replace('#include <color_fragment>', `
      float a0 = fract(flowT * 0.36), a1 = fract(flowT * 0.36 + 0.5), n = mix(lace(vFp.xz - vFo.xy * a0 * 2.8), lace(vFp.xz - vFo.xy * a1 * 2.8 + 11.0), abs(a0 * 2.0 - 1.0));
      float froth = smoothstep(0.98 - vFo.z, 1.62 - vFo.z * 0.86, n + 0.10), fizz = texture2D(flowTex, vFp.xz / 2.3 - vFo.xy * a0 * 0.4).b; froth *= mix(0.55 + 0.75 * fizz, 1.0, vFo.z * 0.6);
      diffuseColor.rgb = mix(vec3(0.30, 0.42, 0.43), vec3(0.74, 0.79, 0.79), froth); diffuseColor.a *= min(froth, 1.0) * 0.88;`)
    .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);')
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * floodLit * vec3(0.05, 0.075, 0.10);');
  SITE_LIGHT.apply(sh, 'vFp', 'vec3(0.0, 1.0, 0.0)');
};
foamMat.customProgramCacheKey = () => 'foam';

/* 水霧：一團團永遠面向鏡頭的薄雲，從落水處湧出來、升高、變大、散掉 */
const sprayMat = keep(new THREE.ShaderMaterial({
  transparent: true, depthWrite: false,
  uniforms: { map: { value: CLOUD_TEX }, t: FLOW_T, light: WATER.mat.uniforms.light, sunCol: WATER.mat.uniforms.sunCol, sky: WATER.mat.uniforms.sky, fogColor: WATER.mat.uniforms.fogColor, fogFar: WATER.mat.uniforms.fogFar, flood: FLOOD },
  vertexShader: `
attribute vec4 aAt, aGo; uniform float t; varying vec2 vU; varying float vA, vZ, vLow;
void main(){ float life = fract(t * (0.055 + 0.05 * aAt.w) + aAt.w * 7.31), a = aAt.w * 40.0 + life * (aAt.w - 0.5) * 2.4;
  vec3 p = aAt.xyz + aGo.xyz * (life * 1.6 - life * life * 0.6); float s = aGo.w * (0.35 + 0.95 * sqrt(life));
  vec4 m = viewMatrix * vec4(p, 1.0); vec2 q = mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy; m.xy += q * s; m.z += s * 0.55; vU = position.xy * 0.5 + 0.5; vZ = -m.z;
  vA = smoothstep(0.0, 0.12, life) * pow(1.0 - life, 1.3) * smoothstep(2.0, 14.0, vZ); vLow = exp(-life * 2.0); gl_Position = projectionMatrix * m; }`,
  fragmentShader: `
uniform sampler2D map; uniform float light, fogFar, flood; uniform vec3 sunCol, sky, fogColor; varying vec2 vU; varying float vA, vZ, vLow;
void main(){ vec4 c = texture2D(map, vU); float a = c.a * vA * 0.26; if (a < 0.004) discard;
  vec3 k = (sky * 0.55 + sunCol * 0.16 + 0.30 * light) * (0.75 + 0.25 * c.r) + flood * vec3(0.10, 0.15, 0.20) * vLow; float f = 1.0 - exp(-pow(vZ / fogFar * 1.5, 1.5)); gl_FragColor = vec4(mix(k, fogColor, f), a * (1.0 - 0.6 * f)); }`
}));
/* spots 是一團團水霧的 [x, y, z, 往哪裡飄 x, y, z, 最大的半徑] */
function sprayCloud(spots, rnd) {
  const q = new THREE.PlaneGeometry(2, 2), g = new THREE.InstancedBufferGeometry(), at = [], go = [], b = new THREE.Box3(); g.index = q.index; g.setAttribute('position', q.attributes.position); let big = 0;
  for (const [x, y, z, a, u, c, s] of spots) { at.push(x, y, z, rnd()); go.push(a, u, c, s); b.expandByPoint(_v.set(x, y, z)); big = Math.max(big, s * 1.5 + Math.hypot(a, u, c)); }
  g.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(at), 4)); g.setAttribute('aGo', new THREE.InstancedBufferAttribute(new Float32Array(go), 4)); g.instanceCount = spots.length;
  g.boundingSphere = b.getBoundingSphere(new THREE.Sphere()); g.boundingSphere.radius += big; const m = new THREE.Mesh(g, sprayMat); m.renderOrder = 3; world.add(m); return m;
}
