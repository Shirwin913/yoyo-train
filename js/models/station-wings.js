/* 車站的大小：每一站能蓋多長的月台、雨棚和站房，以及要別人讓開的範圍 */
'use strict';

/* 尺寸都是公尺。half 是從大廳中央到側牆的距離；大廳兩邊接玻璃候車廳，盡頭是兩層樓的端亭 */
const HALL = { half: 9.4 }, WING = { len: 10.6 }, PAVILION = { len: 8, hx: 4.25 };

/* 這一站能蓋多大：月台兩端遇到橋或隧道就縮短；軌道夠平、地面夠穩，大廳兩側才接側翼。
   結果記在車站上（每項都是 [後端, 前端]），月台、雨棚、花園、草地和樹都照它讓位 */
function stationSize(st) {
  const open = q => { const i = idxOf(st.sc + q); return BR[i] < 0.02 && TUL[i] < 0.02; }, c = frameAt(st.sc, 0), full = HALL.half + WING.len + PAVILION.len;
  st.plat = [-1, 1].map(e => [54, 47.5, 41].find(d => range(34, d, 1).every(k => open(e * k))) || 34.5);
  st.roof = st.plat.map(d => d > 47 ? 40 : 28);
  st.wing = [-1, 1].map((e, i) => st.plat[i] > 47 && [HALL.half + 3, full * 0.7, full + 0.5].every(q => { const f = frameAt(st.sc + e * q, 0); return Math.abs(f.y - c.y) < 1.2 && [11, 15, 19.4].every(o => { const p = frameAt(st.sc + e * q, o), h = terrainH(p.x, p.z); return h > waterY + 1 && h < f.y + 0.85 && h > f.y - 3.4; }); }));
  st.half = st.wing.map(w => w ? full : HALL.half); st.mid = c;
}
/* 站房、月台與四周鋪面佔掉的地。礦坑、田地、石頭、房子和野外道路都要讓開 */
const onStation = (x, z, m) => stations.some(st => {
  if (!st.mid) return false; const c = st.mid, dx = x - c.x, dz = z - c.z; if (Math.abs(dx) > 90 || Math.abs(dz) > 90) return false;
  if (st.square) { nearest(x, z); if (onSquare(st, x, z, Math.min(m, 5.5))) return true; }
  const q = dx * c.tx + dz * c.tz, o = dx * c.sx + dz * c.sz, e = q < 0 ? 0 : 1, a = Math.abs(q);
  return o > 1 - m && (a < st.half[e] + 1 + m ? o < 20.5 + m : a < st.plat[e] + 1 + m && o < 9 + m);
});
