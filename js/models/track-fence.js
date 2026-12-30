/* 市區鐵道兩側的圍籬：矮石座、石柱和墨綠色的直條鐵欄杆，圍籬裡面鋪碎石。
   郊外只有車站前後有一小段；平交道、行人道、橋和隧道的地方斷開 */
'use strict';

/* o 是圍籬離軌道的距離；on 記錄軌道的每一點哪一側鋪了碎石：1 是車站那一側，2 是對側 */
const TRACK_FENCE = { o: 6.9, on: null };
/* 剛查過 nearest(x, z) 之後呼叫：是不是圍籬裡面的碎石地；m 是另外多留的寬度 */
function onTrackbed(x, z, m = 0) { const on = TRACK_FENCE.on; return !!on && NT_d < TRACK_FENCE.o + 0.15 + m && (on[NT_i] & (trackSide(x, z) > 0 ? 1 : 2)) > 0; }

/* 欄杆的直條只畫在一片平面上，由著色器算出每個像素被鐵條遮住多少。遠看會變成一層淡淡的影子，不會閃爍 */
const barMat = keep(TM({ color: 0x2b4137, roughness: 0.55, metalness: 0.25, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
barMat.onBeforeCompile = sh => {
  sh.vertexShader = 'attribute float along;varying float vAlong;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvAlong=along;');
  sh.fragmentShader = 'varying float vAlong;\nfloat barSum(float x,float r){return floor(x/0.125)*2.*r+clamp(mod(x,0.125)-0.0625+r,0.,2.*r);}\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
    float facing=max(abs(dot(normalize(vNormal),normalize(vViewPosition))),0.2),r=min(0.0105/facing,0.055),w=max(fwidth(vAlong)*1.5,1e-4);
    diffuseColor.a=clamp((barSum(vAlong+0.5*w,r)-barSum(vAlong-0.5*w,r))/w,0.,1.);
    float side=(mod(vAlong,0.125)-0.0625)/r;diffuseColor.rgb*=mix(0.72+0.5*sqrt(max(0.,1.-side*side)),1.05,smoothstep(0.004,0.03,w));`);
};
barMat.customProgramCacheKey = () => 'railBars';

{ const make = f => { const l = [], A = grp(l, 0, 0, 0, 0); f((k, g, c, ...a) => A(as(k, g), c, ...a)); const g = mergeGeos(l); g.userData.keep = true; return g; }, ir = 0x2b4137;
  PROPS.railPost = make(S => { S(SK.iron, RB(0.07, 1.36, 0.07, 0.01), ir, 0, 0.9, 0); S(SK.iron, lathe([[0.05, 0], [0.05, 0.02], [0.022, 0.035], [0.042, 0.07], [0.03, 0.105], [0, 0.118]], 10), ir, 0, 1.57, 0); });
  PROPS.railPier = make(S => { S(SK.stone, RB(0.42, 2.05, 0.42, 0.02), 0xb3a994, 0, 0.72, 0); S(SK.plaster, RB(0.54, 0.12, 0.54, 0.025), 0xc2b9a6, 0, 1.79, 0); S(SK.plaster, lathe([[0.2, 0], [0.2, 0.03], [0.09, 0.07], [0.14, 0.16], [0.1, 0.27], [0, 0.3]], 18), 0xc2b9a6, 0, 1.84, 0); }); }

function buildTrackFence() {
  const on = TRACK_FENCE.on = new Uint8Array(Ns), bag = new PropBag(), O = TRACK_FENCE.o, n = Math.floor(L / 2.5), step = L / n, layers = new Map(), at = (s, o) => { const f = frameAt(s, o); return [f.x, landY(f.x, f.z) - 0.055, f.z]; };
  const layer = s => { const k = Math.floor(s / 110); return layers.get(k) || layers.set(k, { solid: [], floor: [], bars: { P: [], N: [], A: [] } }).get(k); };
  /* 最近的車站，以及沿鐵道離它多遠 */
  const halt = s => { for (const st of stations) { const q = ((s - st.sc) % L + 1.5 * L) % L - L / 2; if (st.plat && Math.abs(q) < 90) return [st, q]; } return [null, 0]; };
  for (const side of [1, -1]) {
    /* 每一段：0 什麼都沒有、1 只鋪碎石、2 碎石加圍籬 */
    const node = Array.from({ length: n + 1 }, (_, i) => {
      const s = i * step, k = idxOf(s), [st, q] = halt(s), e = q < 0 ? 0 : 1; if (BR[k] > 0.03 || TUL[k] > 0.03 || !(zoneArr[k] === 1 || st && Math.abs(q) < st.plat[e] + 13) || st && side > 0 && Math.abs(q) < st.plat[e] + 0.4) return 0;
      const f = frameAt(s, side * O), y = terrainH(f.x, f.z); if (y < waterY + 1.2 || Math.abs(y - f.y + 0.75) > 0.6) return 0; return crossings.some(c => onCrossingRoad(c, f.x, f.z, 1.9)) || st && side > 0 && Math.abs(q) < st.plat[e] + 3 ? 1 : 2;
    }), seg = Array.from({ length: n }, (_, i) => { const [st, q] = halt((i + 0.5) * step), v = Math.min(node[i], node[i + 1]); return v === 2 && st && st.walk !== undefined && Math.abs(q - st.walk) < step / 2 + 0.95 ? 1 : v; });
    seg.forEach((v, i) => {
      if (!v) return; const s = i * step, T = layer(s); for (let k = idxOf(s); ; k = (k + 1) % Ns) { on[k] |= side > 0 ? 1 : 2; if (k === idxOf(s + step)) break; }
      new Street(0, 1, s, s + step, [2.9, 4.8, O - 0.08].map(o => ({ o, y: 0.04, c: 0x625b52, k: SK.rubble })), (q, o) => at(q, side * o)).build(T.floor);
      if (v < 2) return; const a = at(s, side * O), b = at(s + step, side * O), up = (p, h) => [p[0], p[1] + h, p[2]], len = Math.hypot(b[0] - a[0], b[2] - a[2]), nx = (b[2] - a[2]) / len, nz = -(b[0] - a[0]) / len;
      stick(T.solid, up(a, 0.02), up(b, 0.02), 0.24, 0.5, 0x9d9585, SK.stone); stick(T.solid, up(a, 0.29), up(b, 0.29), 0.3, 0.07, 0xb3a994, SK.plaster); for (const h of [0.42, 1.42]) stick(T.solid, up(a, h), up(b, h), 0.045, 0.045, 0x2b4137, SK.iron);
      for (const [p, h, d] of [[a, 0.42, 0], [b, 0.42, len], [b, 1.56, len], [a, 0.42, 0], [b, 1.56, len], [a, 1.56, 0]]) { T.bars.P.push(...up(p, h)); T.bars.N.push(nx, 0, nz); T.bars.A.push(d); }
      const hd = frameAt(s, 0).hd; bag.put(seg[i - 1] !== 2 || i % 8 === 0 ? 'railPier' : 'railPost', a, hd); if (seg[i + 1] !== 2) bag.put('railPier', b, hd);
    });
  }
  for (const { solid, floor, bars } of layers.values()) {
    meshOf(solid, vcMat); meshOf(floor, vcMat, null, false); if (!bars.P.length) continue;
    const g = rawGeo(bars.P, bars.N); g.setAttribute('along', new THREE.Float32BufferAttribute(bars.A, 1)); const m = new THREE.Mesh(g, barMat); m.receiveShadow = true; world.add(m);
  }
  bag.flush();
}
