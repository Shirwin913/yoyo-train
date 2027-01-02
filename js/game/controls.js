/* 按鈕、鍵盤、滑鼠操作與提示 */
'use strict';

/* ================= UI ================= */
let toastT=0;function toast(msg,sec){const t=$('toast');t.textContent=msg;t.classList.add('show');toastT=sec||3.5;}
let vnT=0;function setView(v){view=v;$('viewLbl').textContent=VIEWS[v];const vn=$('viewName');vn.textContent='🎥 '+VIEWS[v];vn.classList.add('show');vnT=1.4;
  $('vign').style.display=(v===1||v===2)?'block':'none';
  if(v===1){fpYaw=0;fpPitch=-0.04;}if(v===2){fpYaw=Math.PI/2+0.15;fpPitch=-0.08;}if(v===3){cine.s=-1e9;cine.mode='';}RIDE.t=null;RIDE.hold=RIDE.base=0;camInit=false;clearPan();
  camera.fov=v===2?62:v===1?68:v===0?45:60;camera.updateProjectionMatrix();}
function setAuto(a){auto=a;$('bAuto').classList.toggle('on',a);if(a)cruise=clamp(Math.max(speed,10),5,28);toast(a?'🤖 自動駕駛：會在每一站停靠':'🕹️ 手動駕駛：W/S 控制動力，空白鍵煞車',2.5);}
function horn(){initAudio();whistle();for(let i=0;i<10;i++)setTimeout(()=>puff(1.2),i*60);}
function cycleTime(){timeIdx=(timeIdx+1)%TIMES.length;const T=TIMES[timeIdx];$('timeLbl').textContent=T.n;cycle=T.t===null;if(!cycle)todTarget=T.t;toast(cycle?'🌗 日夜循環開啟（約 4 分鐘一天）':'🕰️ '+T.n,2);}
function toggleRain(){rainOn=!rainOn;if(!rainOn)rainbowT=60;$('bRain').classList.toggle('on',rainOn);toast(rainOn?'🌧️ 下起了雨…':'☀️ 雨停了',2);}
let eco=false;try{eco=localStorage.getItem('yoyo-eco')==='1';}catch(_){} $('bEco').classList.toggle('on',eco);
function toggleEco(){eco=!eco;$('bEco').classList.toggle('on',eco);toast(eco?'🍃 省電：每秒 30 格，顯示卡用量約減半':'🍃 省電已關閉',3);try{localStorage.setItem('yoyo-eco',eco?'1':'0');}catch(_){}}
function toggleMute(){initAudio();muted=!muted;$('muteIco').textContent=muted?'🔇':'🔊';if(master)master.gain.value=muted?0:0.7;}
function toggleHide(){$('ui').classList.toggle('hidden');}
/* 換列車；選過的會記在瀏覽器裡 */
function chooseTrain(id){useTrain(id);const T=TRAINS[id];$('trainLbl').textContent=T.name;$('trainIco').textContent=$('tourTrain').textContent=T.icon;for(const b of document.querySelectorAll('#trains button'))b.setAttribute('aria-checked',String(b.dataset.train===id));if(view===2)$('viewLbl').textContent=VIEWS[2];try{localStorage.setItem('yoyo-train',id);}catch(_){}}
function nextTrain(){const ids=Object.keys(TRAINS),id=ids[(ids.indexOf(train.id)+1)%ids.length];chooseTrain(id);if(!previewing)toast(TRAINS[id].icon+' '+TRAINS[id].name+' · '+TRAINS[id].note,3);}
for(const b of document.querySelectorAll('#trains button'))b.onclick=()=>chooseTrain(b.dataset.train);
$('bTrain').onclick=$('tourTrain').onclick=nextTrain;
function newMap(){$('loading').classList.remove('gone');setTimeout(()=>{genWorld(Math.floor(Math.random()*999999));resetTrain();$('loading').classList.add('gone');toast('🗺️ 歡迎來到 '+stations[0].name+'站',3);},60);}
$('bView').onclick=()=>setView((view+1)%4);
$('bHorn').onclick=horn;$('bAuto').onclick=()=>setAuto(!auto);$('bTime').onclick=cycleTime;$('bRain').onclick=toggleRain;$('bNew').onclick=newMap;$('bMute').onclick=toggleMute;$('bEco').onclick=toggleEco;
let lastZone=-1;const ZN=['','🏰 童話小鎮','🏔️ 北歐雪山','🌲 北歐峽灣森林','🏜️ 美西大峽谷'];
$('bHide').onclick=()=>{toggleHide();toast('🫥 放空模式：按 U 或點兩下畫面恢復介面',3);};
const hold=(id,set)=>{const el=$(id);const on=e=>{e.preventDefault();set(true);},off=()=>set(false);el.addEventListener('pointerdown',on);el.addEventListener('pointerup',off);el.addEventListener('pointerleave',off);el.addEventListener('pointercancel',off);};
hold('bUp',v=>upHeld=v);hold('bDown',v=>downHeld=v);hold('bBrake',v=>brakeHeld=v);
addEventListener('keydown',e=>{if(previewing){
    if(e.ctrlKey||e.metaKey||e.altKey)return;
    if(e.code==='KeyP'&&!e.repeat)requestPhoto();
    if(e.code==='KeyT'&&!e.repeat)nextPhotoTime();
    if(e.code==='KeyU'&&!e.repeat)$('tour').hidden=!$('tour').hidden;
    if(e.code==='KeyG'&&!e.repeat)nextTrain();
    if(e.code==='Escape')leavePreview();
    if(e.code!=='KeyR')return;
  }
  if(e.repeat){keys[e.code]=true;return;}keys[e.code]=true;
  switch(e.code){case'KeyC':case'KeyV':setView((view+1)%4);break;case'KeyH':horn();break;case'KeyA':setAuto(!auto);break;case'KeyT':cycleTime();break;case'KeyR':toggleRain();break;
    case'KeyN':newMap();break;case'KeyG':nextTrain();break;case'KeyM':toggleMute();break;case'KeyE':toggleEco();break;case'KeyU':toggleHide();break;case'Digit1':setView(0);break;case'Digit2':setView(1);break;case'Digit3':setView(2);break;case'Digit4':setView(3);break;}
  if(['Space','ArrowUp','ArrowDown'].includes(e.code))e.preventDefault();});
addEventListener('keyup',e=>{keys[e.code]=false;});
function clearInput(){for(const code in keys)keys[code]=false;upHeld=downHeld=brakeHeld=false;drag=null;}
addEventListener('blur',clearInput);
document.addEventListener('visibilitychange',()=>{if(document.hidden)clearInput();});
const cv=renderer.domElement;let drag=null,panHint=false;
/* 右鍵拖曳：畫面跟著游標走。水平最遠 120 公尺，往上最高 60 公尺 */
function panView(dx,dy){const still=previewing&&photoFocus;if(!still&&RIDE.hold>0.4)return;
  const k=2*orbitDist*Math.tan(camera.fov*Math.PI/360)/cv.clientHeight,e=camera.matrixWorld.elements,x=(dy*e[4]-dx*e[0])*k,z=(dy*e[6]-dx*e[2])*k,h=still?0:camHd,c=Math.cos(h),s=Math.sin(h);
  panBack=false;camPan.x+=x*c-z*s;camPan.z+=x*s+z*c;camPan.y+=(dy*e[5]-dx*e[1])*k;const far=Math.hypot(camPan.x,camPan.z)/120;if(far>1){camPan.x/=far;camPan.z/=far;}
  const base=still?photoFocus.y:loco.position.y+2.35;camPan.y=Math.min(panned(still?_v.copy(photoFocus):_v.set(loco.position.x,base,loco.position.z),h).y-base,60);
  if(!panHint&&!previewing){panHint=true;toast('🖐️ 右鍵點一下，鏡頭回到火車',3);}}
cv.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,moved:0};cv.setPointerCapture(e.pointerId);});
cv.addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;drag.moved+=Math.abs(dx)+Math.abs(dy);if(drag.moved>3)photoStill=false;
  if(view===0&&e.buttons&2){if(drag.moved>3)panView(dx,dy);}else if(view===0){orbitYaw-=dx*0.006;orbitPitch=clamp(orbitPitch+dy*0.005,0.03,1.35);}else if(view===1||view===2){fpYaw-=dx*0.004;fpPitch=clamp(fpPitch-dy*0.004,-1.1,1.0);if(view===2)fpYaw=clamp(fpYaw,0.1,Math.PI-0.1);}});
cv.addEventListener('pointerup',e=>{if(e.button===2&&drag&&drag.moved<=3)panBack=true;drag=null;});cv.addEventListener('pointercancel',()=>drag=null);
addEventListener('contextmenu',e=>e.preventDefault());
cv.addEventListener('wheel',e=>{e.preventDefault();photoStill=false;if(view===0)orbitDist=clamp(orbitDist*(1+e.deltaY*0.001),9,160);else if(view!==3){camera.fov=clamp(camera.fov+e.deltaY*0.03,25,85);camera.updateProjectionMatrix();}},{passive:false});
cv.addEventListener('dblclick',()=>{if(previewing)$('tour').hidden=!$('tour').hidden;else if($('ui').classList.contains('hidden'))toggleHide();});
SHADERS.later(()=>{$('go').textContent='開始旅程';$('go').disabled=$('tourOpen').disabled=false;}); /* 第一格畫面好了才能按 */
$('go').onclick=()=>{initAudio();if(ac&&ac.state==='suspended')ac.resume();started=true;$('start').inert=true;rainbowT=0;$('start').classList.add('gone');setView(0);toast('🚉 '+stations[0].name+'站 · 列車即將出發',3);};
