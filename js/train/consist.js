/* 可以選的三列火車。換車時整組車輛一起換掉，頭燈與駕駛室的燈是共用的 */
'use strict';

/* cab、win 是駕駛室與車窗視角的位置；head、spill、lantern 是三盞燈在車頭上的位置 */
const TRAINS = {
  steam: { name: '蒸汽火車', icon: '🚂', note: '紅色蒸汽機車與三節復古客車', kind: 'steam', seat: '車廂窗邊', cab: [0.4, 4.0, -3.96], win: [2, 0.3, 2.55, 0.7], head: [0, 3.95, 6.1], spill: [0, 3.82, 6.77], lantern: [0, 4.34, -4.48], warm: true },
  express: { name: '流線特急', icon: '🚄', note: '四節流線型電聯車，大片擋風玻璃', kind: 'electric', seat: '車廂窗邊', cab: [0.34, 2.74, 3.62], win: [1, 0.62, 2.44, 1.5], head: [0, 2.6, 6.2], spill: [0, 1.5, 7.0], lantern: [0, 3.2, 3.0], build: buildExpress },
  freight: { name: '貨運列車', icon: '🚃', note: '現代柴電機車、五節貨車與守車', kind: 'diesel', seat: '守車窗邊', cab: [0.5, 3.16, 3.0], win: [6, 0.72, 2.5, -0.12], head: [0, 3.82, 4.6], spill: [0, 1.7, 6.7], lantern: [0, 3.6, 3.0], build: buildFreight }
};
const SETS = {}, trainLights = { spill: loco.userData.spill, lantern: loco.userData.lantern };
let train = null;
const roster = id => ({ id, kind: TRAINS[id].kind, loco, vehicles, couplings, wheels, rodSet, cabNeedles, parts: [...vehicles.map(v => v.g), ...couplings.flatMap(c => c.bellows ? [c.g, c.bellows] : [c.g])] });
/* 第一次選到才建模，之後留著重複使用 */
function assemble(id) { loco = new THREE.Group(); vehicles = []; couplings = []; wheels = []; rodSet = []; cabNeedles = []; TRAINS[id].build(); loco.userData.lampMat = headLampMat; return roster(id); }
function measureTrain() { TRAIN_LEN = vehicles.reduce((a, v) => a + v.len + v.gap, 0); axleOffsets = []; let s = 0; for (const v of vehicles) { axleOffsets.push(s + v.inset - 0.9, s + v.inset + 0.9, s + v.len - v.inset - 0.9, s + v.len - v.inset + 0.9); s += v.len + v.gap; } }
SETS.steam = train = roster('steam'); measureTrain();

function useTrain(id) {
  if (!TRAINS[id] || train.id === id) return;
  const before = TRAIN_LEN, T = TRAINS[id]; for (const o of train.parts) scene.remove(o);
  train = SETS[id] || (SETS[id] = assemble(id)); ({ loco, vehicles, couplings, wheels, rodSet, cabNeedles } = train); measureTrain();
  for (const o of train.parts) scene.add(o);
  const { spill, lantern } = trainLights; loco.add(headlight, headlight.target, spill, lantern); Object.assign(loco.userData, trainLights);
  headlight.position.set(...T.head); headlight.color.set(T.warm ? 0xffe7b0 : 0xeef3ff); spill.position.set(...T.spill); spill.color.set(T.warm ? 0xffbf79 : 0xdfe8ff); lantern.position.set(...T.lantern); lantern.color.set(T.warm ? 0xffac56 : 0xffe2bd);
  VIEWS[2] = T.seat; for (const p of smoke) p.s.visible = false;
  /* 停車點以整列車的中央對準月台，換車後車頭位置要跟著改 */
  if (stations.length) { for (const st of stations) st.stopS = st.sc + TRAIN_LEN / 2; sHead += (TRAIN_LEN - before) / 2; departS += (TRAIN_LEN - before) / 2; lastJoint = axleOffsets.map(o => Math.floor((sHead - o) / 18)); placeTrain(); }
}
