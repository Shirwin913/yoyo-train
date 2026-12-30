/* 按鈕、鍵盤、滑鼠操作與提示 */
'use strict';

/* ================= UI ================= */
let toastT=0;function toast(msg,sec){const t=$('toast');t.textContent=msg;t.classList.add('show');toastT=sec||3.5;}
let vnT=0;function setView(v){view=v;$('viewLbl').textContent=VIEWS[v];const vn=$('viewName');vn.textContent='🎥 '+VIEWS[v];vn.classList.add('show');vnT=1.4;
  $('vign').style.display=(v===1||v===2)?'block':'none';
  if(v===1){fpYaw=0;fpPitch=-0.04;}if(v===2){fpYaw=Math.PI/2+0.15;fpPitch=-0.08;}if(v===3)cine.s=-1e9;camInit=false;
  camera.fov=v===2?62:v===1?68:v===0?45:60;camera.updateProjectionMatrix();}
function setAuto(a){auto=a;$('bAuto').classList.toggle('on',a);if(a)cruise=clamp(Math.max(speed,10),5,28);toast(a?'🤖 自動駕駛：會在每一站停靠':'🕹️ 手動駕駛：W/S 控制動力，空白鍵煞車',2.5);}
function horn(){initAudio();whistle();for(let i=0;i<10;i++)setTimeout(()=>puff(1.2),i*60);}
function cycleTime(){timeIdx=(timeIdx+1)%TIMES.length;const T=TIMES[timeIdx];$('timeLbl').textContent=T.n;cycle=T.t===null;if(!cycle)todTarget=T.t;toast(cycle?'🌗 日夜循環開啟（約 4 分鐘一天）':'🕰️ '+T.n,2);}
function toggleRain(){rainOn=!rainOn;if(!rainOn)rainbowT=60;$('bRain').classList.toggle('on',rainOn);toast(rainOn?'🌧️ 下起了雨…':'☀️ 雨停了',2);}
function toggleMute(){initAudio();muted=!muted;$('muteIco').textContent=muted?'🔇':'🔊';if(master)master.gain.value=muted?0:0.7;}
function toggleHide(){$('ui').classList.toggle('hidden');}
function newMap(){$('loading').classList.remove('gone');setTimeout(()=>{genWorld(Math.floor(Math.random()*999999));resetTrain();$('loading').classList.add('gone');toast('🗺️ 歡迎來到 '+stations[0].name+'站',3);},60);}
$('bView').onclick=()=>setView((view+1)%4);
$('bHorn').onclick=horn;$('bAuto').onclick=()=>setAuto(!auto);$('bTime').onclick=cycleTime;$('bRain').onclick=toggleRain;$('bNew').onclick=newMap;$('bMute').onclick=toggleMute;
let lastZone=-1;const ZN=['','🏰 童話小鎮','🏔️ 北歐雪山','🌲 北歐峽灣森林','🏜️ 美西大峽谷'];
$('bHide').onclick=()=>{toggleHide();toast('🫥 放空模式：按 U 或點兩下畫面恢復介面',3);};
const hold=(id,set)=>{const el=$(id);const on=e=>{e.preventDefault();set(true);},off=()=>set(false);el.addEventListener('pointerdown',on);el.addEventListener('pointerup',off);el.addEventListener('pointerleave',off);el.addEventListener('pointercancel',off);};
hold('bUp',v=>upHeld=v);hold('bDown',v=>downHeld=v);hold('bBrake',v=>brakeHeld=v);
addEventListener('keydown',e=>{if(previewing){
    if(e.ctrlKey||e.metaKey||e.altKey)return;
    if(e.code==='KeyP'&&!e.repeat)requestPhoto();
    if(e.code==='KeyT'&&!e.repeat)nextPhotoTime();
    if(e.code==='KeyU'&&!e.repeat)$('tour').hidden=!$('tour').hidden;
    if(e.code==='Escape')leavePreview();
    if(e.code!=='KeyR')return;
  }
  if(e.repeat){keys[e.code]=true;return;}keys[e.code]=true;
  switch(e.code){case'KeyC':case'KeyV':setView((view+1)%4);break;case'KeyH':horn();break;case'KeyA':setAuto(!auto);break;case'KeyT':cycleTime();break;case'KeyR':toggleRain();break;
    case'KeyN':newMap();break;case'KeyM':toggleMute();break;case'KeyU':toggleHide();break;case'Digit1':setView(0);break;case'Digit2':setView(1);break;case'Digit3':setView(2);break;case'Digit4':setView(3);break;}
  if(['Space','ArrowUp','ArrowDown'].includes(e.code))e.preventDefault();});
addEventListener('keyup',e=>{keys[e.code]=false;});
function clearInput(){for(const code in keys)keys[code]=false;upHeld=downHeld=brakeHeld=false;drag=null;}
addEventListener('blur',clearInput);
document.addEventListener('visibilitychange',()=>{if(document.hidden)clearInput();});
const cv=renderer.domElement;let drag=null;
cv.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY};cv.setPointerCapture(e.pointerId);});
cv.addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;
  if(view===0){orbitYaw-=dx*0.006;orbitPitch=clamp(orbitPitch+dy*0.005,0.03,1.35);}else if(view===1||view===2){fpYaw-=dx*0.004;fpPitch=clamp(fpPitch-dy*0.004,-1.1,1.0);if(view===2)fpYaw=clamp(fpYaw,0.1,Math.PI-0.1);}});
cv.addEventListener('pointerup',()=>drag=null);cv.addEventListener('pointercancel',()=>drag=null);
cv.addEventListener('wheel',e=>{e.preventDefault();if(view===0)orbitDist=clamp(orbitDist*(1+e.deltaY*0.001),9,160);else if(view!==3){camera.fov=clamp(camera.fov+e.deltaY*0.03,25,85);camera.updateProjectionMatrix();}},{passive:false});
cv.addEventListener('dblclick',()=>{if(previewing)$('tour').hidden=!$('tour').hidden;else if($('ui').classList.contains('hidden'))toggleHide();});
$('go').onclick=()=>{initAudio();if(ac&&ac.state==='suspended')ac.resume();started=true;$('start').inert=true;rainbowT=0;$('start').classList.add('gone');setView(0);toast('🚉 '+stations[0].name+'站 · 列車即將出發',3);};
