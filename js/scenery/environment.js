/* 日夜與天氣對光線的影響 */
'use strict';

/* ================= environment ================= */
const C=h=>new THREE.Color(h);
const PAL={dTop:C(0x2f6fd0),dBot:C(0xbfd6ea),nTop:C(0x03060f),nBot:C(0x0e1526),sTop:C(0x3a4a8a),sBot:C(0xf08a4a),rTop:C(0x4c535a),rBot:C(0x7c838a),white:C(0xffffff),warm:C(0xff9a50),hemiD:C(0xbcd4ee),hemiN:C(0x1a2240)};
const cTop=new THREE.Color(),cBot=new THREE.Color(),cTmp=new THREE.Color();const sunDir=new THREE.Vector3();let nightF=0,dayF=1;
function applyEnv(){const th=(tod-0.25)*Math.PI*2;const el=Math.sin(th);sunDir.set(Math.cos(th),el,0.35).normalize();
  const d=smooth(-0.12,0.3,el);const s=clamp(1-Math.abs(el-0.04)/0.28,0,1);dayF=d;nightF=1-d;
  cTop.copy(PAL.nTop).lerp(PAL.dTop,d).lerp(PAL.sTop,s*0.4);cBot.copy(PAL.nBot).lerp(PAL.dBot,d).lerp(PAL.sBot,s*0.75);
  const rk=rainAmt*(0.42+0.56*d);cTop.lerp(cTmp.copy(PAL.rTop).multiplyScalar(0.3+0.7*d),rk);cBot.lerp(cTmp.copy(PAL.rBot).multiplyScalar(0.3+0.7*d),rk);
  skyMat.uniforms.top.value.copy(cTop);skyMat.uniforms.bottom.value.copy(cBot);skyMat.uniforms.sunDir.value.copy(sunDir);
  skyMat.uniforms.sunCol.value.copy(PAL.white).lerp(PAL.warm,s).multiplyScalar(smooth(-0.08,0.05,el)*(1-rainAmt*0.85));skyMat.uniforms.moonVis.value=smooth(0.0,-0.25,el)*(1-rainAmt);
  // 靠地的雨霧由地形霧層補足，保留高處山脊的明暗。
  scene.fog.near=lerp(160,50,rainAmt);
  scene.fog.far=lerp(lerp(1000,1650,d),lerp(680,1000,d),rainAmt);
  sun.intensity=d*0.82*(1-rainAmt*0.65);sun.color.copy(PAL.white).lerp(PAL.warm,s*0.8);
  hemi.intensity=(0.05+0.12*d)*(1-rainAmt*0.25);hemi.color.copy(PAL.hemiN).lerp(PAL.hemiD,d);
  moonL.intensity=(1-d)*0.28*(1-rainAmt*0.5);
  const lit=smooth(0.25,0.75,nightF+rainAmt*0.3);const litT=Math.max(lit,locoTun);windowMat.emissiveIntensity=lit*0.9;lampMat.emissiveIntensity=lit;glowMat.opacity=lit*0.85;
  glassMat.emissiveIntensity=lit*0.25;carLampMat.emissiveIntensity=0.25+Math.max(lit,camTun)*0.9;
  headlight.intensity=litT*2.4;loco.userData.lampMat.emissiveIntensity=0.4+litT*0.8;
  sunsetF=s;skyMat.uniforms.haze.value=rainAmt*0.6+s*0.4;if(terrMatRef)terrMatRef.roughness=lerp(0.95,0.5,rainAmt);envGround.material.color.copy(cBot).multiplyScalar(0.3);
  renderer.setClearColor(cBot);applyEnvHQ(d,s,el);}

/* golden：清晨與黃昏的低角度陽光有多強（0~1），下雨會減弱。後製的光束、薄霧、暖色都看它 */
let golden=0;
/* 寫實畫質的光線：強烈的直射日光加上偏藍的天光，夜裡以月光與燈火為主 */
const SUN_DAY=C(0xfff0dc),SUN_LOW=C(0xff8a42);const shR=new THREE.Vector3(),shU=new THREE.Vector3();
function applyEnvHQ(d,s,el){
  wetSteel.value=rainAmt;
  forestWind.value.x=elapsed;forestWind.value.y=0.80+rainAmt*0.75+0.16*Math.sin(elapsed*0.21);
  const vis=smooth(-0.03,0.12,el),dry=1-rainAmt*0.93;
  sun.color.copy(SUN_DAY).lerp(SUN_LOW,s*0.85);sun.intensity=vis*(1.15+1.95*smooth(0.05,0.6,el))*dry;
  hemi.color.copy(cTop).lerp(cBot,0.55).convertSRGBToLinear();{const g=hemi.color.r*0.3+hemi.color.g*0.6+hemi.color.b*0.1;hemi.color.lerp(cTmp.setRGB(g,g,g),0.34*d*(1-rainAmt));}hemi.groundColor.setRGB(0.10,0.085,0.06);
  // 林地的漫反射略偏草綠，開闊砂岩地則保留赭色反光。
  baseNR(loco.position.x,loco.position.z);
  const forestLight=clamp(FOR*(1-BIO)*(1-TOWN),0,1),inTown=clamp(TOWN,0,1);
  hemi.groundColor.lerp(woodlandBounce,forestLight*d).lerp(canyonBounce,BIO*d);
  hemi.groundColor.multiplyScalar(1+1.5*vis*dry*smooth(0.05,0.5,el)*(1-0.6*forestLight));
  CAM_FADE.value=view===0?orbitDist*0.62:0;
  hemi.intensity=(0.20+0.62*d+0.30*s+0.55*rainAmt*d);moonL.intensity=(1-d)*0.42*(1-rainAmt*0.6);
  const moonFill=smooth(0.42,0.97,nightF);
  hemi.color.lerp(moonSky,moonFill);
  hemi.groundColor.lerp(moonGround,moonFill);
  hemi.intensity+=0.52*moonFill;
  const amb=(0.65+0.85*d+0.2*s+0.3*rainAmt);for(const m of ENV_MATS)m.envMapIntensity=m.userData.env0*amb;if(terrMatRef)terrMatRef.envMapIntensity=0.6*amb;
  scene.fog.far*=1.16-0.16*rainAmt;
  scene.fog.color.copy(cBot).convertSRGBToLinear();
  skyMat.uniforms.sunCol.value.copy(sun.color).multiplyScalar(smooth(-0.10,0.06,el)*(1-rainAmt*0.95)*1.5);
  skyMat.uniforms.t.value=elapsed;skyMat.uniforms.rain.value=rainAmt;
  skyMat.uniforms.samples.value=POST.quality.level===0?16:24;
  headlight.intensity=(locoTun>0.3||nightF>0.4||rainAmt>0.5?1:0.15)*Math.max(nightF,locoTun,rainAmt*0.5)*lerp(9,4.5,locoTun);
  const lit=smooth(0.25,0.75,nightF+rainAmt*0.3);windowMat.emissiveIntensity=lit*1.6;lampMat.emissiveIntensity=lit*4;carLampMat.emissiveIntensity=0.4+Math.max(lit,camTun)*2;CABIN.value=Math.max(lit,camTun,locoTun)*0.5;HALL_LIT.value=lit*0.36;AWNING_LIT.value=lit*0.2;FLOOD.value=lit*0.62;awningPool.opacity=lit*0.38;
  const lamps=Math.max(lit,locoTun);
  loco.userData.spill.intensity=lamps*1.9;
  glassDay.value=(0.04+0.62*d)*(1-rainAmt*0.35);MIRROR.value.set(0.03+1.75*d*(1-rainAmt*0.55),inTown,lit,0);MIRROR_SUN.value.copy(sunDir);poolMat.opacity=lit*0.30;carHead.emissiveIntensity=0.12+lit*3.2;beamMat.opacity=Math.max(lit,rainAmt*0.35)*0.55;for(const m of SIGNS)m.emissiveIntensity=lit*0.42;
  glowMat.opacity=haloMat.opacity=lit*0.68;glowMat.visible=haloMat.visible=lanternHalo.visible=lit>0.01;lanternMat.emissiveIntensity=0.04+lit*1.05;lanternHalo.opacity=lit*0.3;skyLanternMat.emissiveIntensity=lit*(1-rainAmt)*1.8;
  loco.userData.lantern.intensity=0.45+lamps*4.6;
  loco.userData.lampMat.emissiveIntensity=(train.kind==='steam'?0.35:1.5)+lamps*2.4;
  golden=Math.min(1,s*1.7)*vis*(1-rainAmt*0.9);
  sun.intensity*=1+golden*0.92;
  if(previewing&&photoSite==='bridge')sun.intensity*=1-0.38*golden;
  hemi.intensity*=1-golden*0.11;
  const u=WATER.mat.uniforms;u.t.value=elapsed;u.rain.value=rainAmt;u.sunDir.value.copy(sunDir);u.sunCol.value.copy(sun.color).multiplyScalar(sun.intensity);
  u.sky.value.copy(cBot).lerp(cTop,0.35).convertSRGBToLinear();u.light.value=0.05+1.1*d*(1-rainAmt*0.45);u.fogColor.value.copy(scene.fog.color);u.fogNear.value=scene.fog.near;u.fogFar.value=scene.fog.far;
  POST.exposure=lerp(1.45,1.0,d)*(1+rainAmt*(0.55+0.35*d)+s*0.30*(1-rainAmt))*(1+eyeTun*1.15); /* 洞裡瞳孔會放大，出洞那一刻外面特別亮 */
}
const moonSky=new THREE.Color(0.19,0.27,0.42),moonGround=new THREE.Color(0.095,0.086,0.092);
const woodlandBounce=new THREE.Color(0.13,0.157,0.078),canyonBounce=new THREE.Color(0.32,0.154,0.088);
/* 陰影跟著火車走，但對齊陰影圖的格點，避免邊緣閃動 */
function snapShadow(p){
  const texel=240/4096;
  shR.set(0,1,0).cross(sunDir).normalize();shU.copy(sunDir).cross(shR);
  const a=p.dot(shR),b=p.dot(shU);return _v.copy(p).addScaledVector(shR,Math.round(a/texel)*texel-a).addScaledVector(shU,Math.round(b/texel)*texel-b);}
/* 需要跟著日夜調整環境光的材質 */
const ENV_MATS=[castleMat,hydroMat,flowMat,foamMat,hallMat,awningMat,hallGlass,bunMat,vcMat,trainPaint,trainMetal,trainMatte,vcMatDS,vcFlat,windowMat,glassMat,grassMat,tuftMat,swardMat,forestMat,needleMat,barkMat,leafMat,whiteMat,paintMat,plateMat,folkMat,carPaint,carDull,carChrome,carGlass,carHead,carTail,desertMat,lanternMat,skyLanternMat];
for(const m of ENV_MATS)m.userData.env0=(m.envMapIntensity||0.45)*(m===trainPaint||m===trainMetal||m===trainMatte||m===windowMat||m===glassMat||m===hallGlass?1:1.35);
for(const m of [enginePaint,engineMetal,coachPaint,coachMetal,glossPaint,tintGlass,cabinMat]){
  m.userData.env0=m.envMapIntensity;ENV_MATS.push(m);
}
