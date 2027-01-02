/* 賞景只在發車前開放。離開時回到同一張地圖的起點。 */
'use strict';
let previewing=false;
let photoSite='',autoLight=0.42,photoTime=-1,photoFocus=null;
let photoStill=true; /* 還是原本取好的景；使用者動過鏡頭就變成 false，背景不再失焦 */
let capturePending=false,encodingPhoto=false,photoStatusTimer;
function applyPhotoTime(){
  const preset=TIMES[photoTime];
  cycle=!!preset&&preset.t===null;
  if(!cycle)tod=todTarget=preset?preset.t:autoLight;
  $('photoTimeLabel').textContent=preset?(cycle?'循環':preset.n):'自動';
}
function nextPhotoTime(){
  photoTime=photoTime===TIMES.length-1?-1:photoTime+1;
  applyPhotoTime();
}
function requestPhoto(){
  if(previewing&&!encodingPhoto)capturePending=true;
}
function photoStatus(text){
  clearTimeout(photoStatusTimer);
  $('photoStatus').textContent=text;
  photoStatusTimer=setTimeout(()=>{$('photoStatus').textContent='';},2200);
}
// 同一幀繪完後就讀取畫布，才能保留後製，也不用讓 WebGL 每幀保留緩衝區。
function capturePhoto(){
  capturePending=false;
  encodingPhoto=true;
  const name='悠悠小火車-'+seed+'-'+photoSite+'.png';
  const done=blob=>{
    encodingPhoto=false;
    if(!blob){photoStatus('無法產生照片，請稍後重試');return;}
    const link=document.createElement('a'),url=URL.createObjectURL(blob);
    link.href=url;link.download=name;
    document.body.appendChild(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
    photoStatus('已產生照片 · '+cv.width+' × '+cv.height);
  };
  try{cv.toBlob(done,'image/png');}catch(e){done(null);}
}
/* 打光：清晨與黃昏的太陽在相反方向。挑能斜照到火車這一側的時間與角度，車身才有立體感 */
const PHOTO_TIMES=[0.283,0.717];
function photoLight(hd,yaws){
  let best={score:-Infinity};
  for(const t of PHOTO_TIMES)for(const yaw of yaws){
    const sx=Math.sign(Math.cos((t-0.25)*Math.PI*2))*0.94,sz=0.34; /* 與 applyEnv 的太陽方向相同 */
    const side=Math.sign(yaw),flank=side*(sx*Math.cos(hd)-sz*Math.sin(hd));
    const front=sx*Math.sin(hd+yaw)+sz*Math.cos(hd+yaw);
    const score=Math.min(flank,0.7)*1.6-Math.abs(front-0.25);
    if(score>best.score)best={score,t,yaw};
  }
  return best;
}
/* 鏡頭在 yaw 方向、dist 公尺外的時候，車頭和後面的車身有幾處被樹或山坡擋住 */
function veiled(s,yaw,dist){
  const head=frameAt(s,0),x=head.x+Math.sin(head.hd+yaw)*dist,z=head.z+Math.cos(head.hd+yaw)*dist;let n=0;
  for(const back of [0,13,28]){
    const p=frameAt(s-back,0),dx=x-p.x,dz=z-p.z,far=Math.hypot(dx,dz);
    if(canopy.obstructed(p.x,p.y+2,p.z,dx/far,dz/far,far+5))n++;
    if([0.4,0.6,0.8].some(t=>groundY(p.x+dx*t,p.z+dz*t)>p.y+3))n++;
  }
  return n;
}
// 在軌道兩側測量五條視線上的稜線高度，優先選前方開闊、背後有層次的山谷。
function mountainView(){
  let best={score:-Infinity,s:stations[0].stopS,yaw:1.1,t:0.33};
  for(let s=0;s<L;s+=19){
    const i=idxOf(s);
    if(zoneArr[i]===1||[-60,-40,-20,0,20].some(d=>TUL[idxOf(s+d)]>0.05))continue;
    const f=frameAt(s,0);
    const mid=frameAt(s-vehicles[0].len/2,0);
    for(const yaw of [-1.32,-0.96,0.96,1.32]){
      const a=f.hd+yaw,dx=Math.sin(a),dz=Math.cos(a);
      let clear=0;
      for(let r=12;r<=84;r+=12){
        const gap=f.y+2+r*0.135-groundY(f.x+dx*r,f.z+dz*r);
        const cover=canopy.cover(f.x+dx*r,f.z+dz*r);
        clear+=clamp((gap-cover*12)/13,-2,1);
      }
      if(clear<1.8)continue;
      let peaks=0,low=1,high=0,forest=0;
      for(let k=-2;k<=2;k++){
        const x=Math.sin(a+k*0.18),z=Math.cos(a+k*0.18);
        let rise=0;
        for(let r=120;r<=1380;r+=28){
          const h=groundY(f.x-x*r,f.z-z*r);
          rise=Math.max(rise,(h-f.y-12)/(84+r));
          if(r<=470)forest+=canopy.cover(f.x-x*r,f.z-z*r);
        }
        peaks+=1-Math.min(1,Math.abs(rise-0.28)*3);
        low=Math.min(low,rise);high=Math.max(high,rise);
      }
      const sun=photoLight(f.hd,[yaw]);
      const distance=86*Math.max(1,1.45/camera.aspect);
      let blocked=0;
      for(const d of [-5,0,5]){
        const vx=dx*distance-d*f.tx,vz=dz*distance-d*f.tz,len=Math.hypot(vx,vz);
        if(canopy.obstructed(mid.x+d*f.tx,mid.y+2,mid.z+d*f.tz,vx/len,vz/len,len))blocked++;
      }
      const grade=Math.max(Math.abs(TT[i*3+1]),Math.abs(TT[idxOf(s-28)*3+1]));
      const score=peaks+clear*0.43+0.65*BR[i]+Math.min(high-low,0.25)*4+0.45*sun.score
        +forest*0.07-grade*5-Math.max(0,high-0.39)*8-2.5*blocked;
      if(score>best.score)best={s,yaw,score,t:sun.t<0.5?0.322:0.678};
    }
  }
  return best;
}
/* 城堡和發電站：從幾個候選的位置和時段裡，挑視線沒有被山和樹擋住、陽光斜斜照到正面的組合。focus 是畫面中心，
   ends 是建築兩端的底部，也要看得到。C 是建築的座標系，這些點都用它的座標 */
function landmarkView(C,focus,ends,eyes){
  const [fx,fz]=C.at(focus[0],focus[2]),fy=C.y+focus[1];let best={score:-Infinity};
  const suns=[0.31,0.34,0.38,0.62,0.66,0.69].map(t=>{ /* 太陽的方向和 applyEnv 相同；沿著它往外走，看有沒有被山擋住 */
    const th=(t-0.25)*Math.PI*2,d=new THREE.Vector3(Math.cos(th),Math.sin(th),0.35).normalize();let shut=0;
    for(const up of [-16,0,16])for(let r=60;r<1100;r+=20)if(groundY(fx+d.x*r,fz+d.z*r)>fy+up+d.y*r){shut++;break;}
    return {t,x:d.x,z:d.z,shut:shut/3,low:1-d.y};
  });
  eyes.forEach(([X,Y,Z],i)=>{
    const [x,z]=C.at(X,Z),y=Math.max(C.y+Y,groundY(x,z)+3);let clear=0,worst=1;
    for(const p of [focus,...ends])for(let t=0,[tx,tz]=C.at(p[0],p[2]);t<0.75;t+=0.05){
      const px=lerp(x,tx,t),pz=lerp(z,tz,t),h=lerp(y,C.y+p[1],t),gap=clamp((h-groundY(px,pz)-canopy.cover(px,pz)*14)/5,-2,1),pier=trackDist(px,pz)<12&&(nearest(px,pz),TUL[NT_i]<0.1&&TP[NT_i*3+1]>h-8)?-2:1;
      clear+=gap/(1+ends.length);worst=Math.min(worst,gap,pier); /* 山和鐵道橋都不能擋在前面 */
    }
    const l=Math.hypot(x-fx,z-fz);
    for(const s of suns){
      const lit=(s.x*(x-fx)+s.z*(z-fz))/l/Math.hypot(s.x,s.z),score=clear+worst*12-i*0.7+7*(s.low*0.7-Math.abs(lit-0.6)-1.6*s.shut);
      if(score>best.score)best={score,t:s.t,d:new THREE.Vector3(x-fx,y-fy,z-fz)};
    }
  });
  photoFocus=new THREE.Vector3(fx,fy,fz);orbitDist=best.d.length();orbitPitch=Math.asin(best.d.y/orbitDist);
  return {yaw:Math.atan2(best.d.x,best.d.z),t:best.t};
}
function previewSite(site){
  if(started)return;
  previewing=true;
  clearInput();
  $('start').classList.add('gone');$('start').inert=true;
  $('ui').classList.add('hidden');$('ui').inert=true;
  $('tour').hidden=false;
  let light,lens=30;
  const bridge=bridges.slice().sort((a,b)=>(b.s1-b.s0)-(a.s1-a.s0))[0];
  $('tour').querySelector('[data-site="bridge"]').disabled=!bridge;
  $('tour').querySelector('[data-site="canyon"]').disabled=!canyonView;
  $('tour').querySelector('[data-site="city"]').disabled=!cityView;
  const hill=HILL.view;$('tour').querySelector('[data-site="hill"]').disabled=!hill;
  const keep=KEEP.view,power=HYDRO.view;
  $('tour').querySelector('[data-site="castle"]').disabled=!keep;
  $('tour').querySelector('[data-site="power"]').disabled=!power;
  photoFocus=null;photoStill=true;
  if(site==='town'){
    const sc=stations[0].sc,p=frameAt(sc+3,40.5),eye=frameAt(sc-37,21);
    photoFocus=new THREE.Vector3(p.x,groundY(p.x,p.z)+3.45,p.z);
    sHead=stations[0].stopS;
    light={yaw:Math.atan2(eye.x-p.x,eye.z-p.z),t:0.364};
    orbitPitch=0.395;orbitDist=Math.hypot(eye.x-p.x,eye.z-p.z)/Math.cos(orbitPitch);lens=46;
  }else if(site==='city'&&cityView){
    const {x,z,hd,side,len}=cityView,q=len*0.1; /* 沿著大道看，市政廳廣場在畫面一側 */
    photoFocus=new THREE.Vector3(x+Math.sin(hd)*q+Math.cos(hd)*side*-5,groundY(x,z)+4.5,z+Math.cos(hd)*q-Math.sin(hd)*side*-5);
    sHead=stations[0].stopS;light={yaw:hd+Math.PI,t:0.36};orbitPitch=0.2;orbitDist=len*0.5+12;lens=50;
  }else if(site==='hill'&&hill){ // 山城：站在月台這一側往山上看，傍晚燈籠剛亮
    const near=hill.side<0,wide=camera.aspect>1.05,[X0,V0,X1,V1,ey]=hillEye(hill),[ex,ez]=hillAt(hill,X0,V0),[fx,fz]=hillAt(hill,X1,V1);
    const d=new THREE.Vector3(ex-fx,0,ez-fz);photoFocus=new THREE.Vector3(fx,hill.y+(near?11.5:13),fz);d.y=ey-photoFocus.y;sHead=hill.st.stopS;
    light={yaw:Math.atan2(d.x,d.z),t:0.738};orbitDist=d.length();orbitPitch=Math.asin(d.y/orbitDist);lens=wide?56:74;
  }else if(site==='castle'&&keep){
    light=landmarkView(keep,[0,36,0],[[-44,16,30],[44,16,30]],[[-60,10,158],[60,10,158],[-30,16,176],[96,18,150],[-96,18,150],[64,44,190],[-64,44,190],[120,50,170],[-120,50,170],[20,60,210],[80,84,190]]);sHead=stations[0].stopS;lens=camera.aspect>1.05?48:70;
  }else if(site==='power'&&power){
    const e=power.side,h=power.P;light=landmarkView(power,[e*3,h*0.5,16],[[-power.ends[0]*0.6,h*0.92,12],[power.ends[1]*0.6,h*0.92,12],[-e*29,8,52],[e*20,12,74]],[[-e*18,26,214],[e*22,22,206],[0,46,228],[-e*36,58,214],[e*40,60,210],[-e*10,84,236],[e*24,96,232],[-e*46,104,206],[e*52,108,204],[0,124,250],[-e*26,20,176],[e*30,18,172],[0,34,262],[e*12,60,290],[-e*20,118,300]]);sHead=stations[0].stopS;lens=camera.aspect>1.05?55:76;
  }else if(site==='canyon'&&canyonView&&canyonView.town){ // 西部小鎮：火車從鎮前經過
    const {along,side,dist}=canyonView,p=frameAt(along+4,side*dist*0.66);
    photoFocus=new THREE.Vector3(p.x,groundY(p.x,p.z)+3.2,p.z);sHead=along-14;
    orbitDist=canyonView.town*0.35+18;lens=52;let least=Infinity;
    [0.13,0.20,0.30].forEach((pitch,i)=>[0.24,0.08,0.42,-0.10,0.60,-0.30,0.80,2.90,3.06,2.72,2.54,3.24,2.34].forEach((turn,j)=>{ // 從幾個角度裡挑一個沒有被岩柱或山坡擋住的
      const yaw=p.hd+side*turn;let cost=i*1.5+j;
      for(let t=0.35;t<=1.1;t+=0.05){const r=orbitDist*t,x=p.x+Math.sin(yaw)*Math.cos(pitch)*r,z=p.z+Math.cos(yaw)*Math.cos(pitch)*r;if(groundY(x,z)>photoFocus.y+Math.sin(pitch)*r-1.5||onWest(x,z,3))cost+=20;}
      for(const a of [-0.65,-0.35,0.35,0.65])for(const d of [6,12,20,30]){ // 畫面兩側也不能貼著山壁
        const r=Math.cos(pitch),x=p.x+Math.sin(yaw)*r*orbitDist-Math.sin(yaw+a)*r*d,z=p.z+Math.cos(yaw)*r*orbitDist-Math.cos(yaw+a)*r*d;if(groundY(x,z)>photoFocus.y+Math.sin(pitch)*(orbitDist-d)-1||onWest(x,z,1)&&d<20)cost+=6;
      }
      if(cost<least){least=cost;light={yaw,t:0.37};orbitPitch=pitch;}
    }));
  }else if(site==='canyon'&&canyonView){
    const {along,side,x,z,h}=canyonView,f=frameAt(along,0);
    sHead=along+vehicles[0].len/2;
    photoFocus=new THREE.Vector3(lerp(f.x,x,0.37),lerp(f.y,h,0.37)+1.65,lerp(f.z,z,0.37));
    light={yaw:f.hd-side*1.06,t:0.37};orbitPitch=0.14;orbitDist=canyonView.dist*0.63+10;lens=43;
  }else if(site==='mountain'){
    light=mountainView();sHead=light.s;orbitPitch=0.115;orbitDist=86;lens=46;
  }else if(site==='bridge'&&bridge){
    let best=-Infinity;
    for(const shift of [17,34,0,51,-17])for(const yaw of [1.18,-1.18]){ // 橋頭常有樹，挑看得清楚的那一段和那一側
      const s=bridge.mid+shift,l=photoLight(frameAt(s,0).hd,[yaw]),score=l.score-1.5*veiled(s,yaw,58)-Math.abs(shift-17)*0.01;
      if(score>best){best=score;sHead=s;light=l;}
    }
    orbitPitch=0.04;orbitDist=58;lens=35;
  }else if(site==='forest'){
    let best=-Infinity;
    for(let s=0;s<L;s+=8){
      const i=idxOf(s);
      if(BR[i]>0.2||TUL[i]>0.1||stations.some(st=>Math.abs(((s-st.sc)%L+1.5*L)%L-L/2)<130))continue; /* 車站前後拍不到山林 */
      const pole=(s+14)%48;if(pole<9||pole>39)continue; /* 避開鏡頭前的電報桿（railside.js 每 48 公尺一根） */
      const f=frameAt(s-6,-8),h=terrainH(f.x,f.z);
      let score=3*FOR+NORD-2*TOWN-2*BIO-Math.abs(h-f.y)*0.3-Math.abs(TT[i*3+1])*3+photoLight(f.hd,[0.62]).score*0.8;
      if(score>best)score-=1.5*veiled(s,0.62,20);
      if(score>best){best=score;sHead=s;}
    }
    light=photoLight(frameAt(sHead,0).hd,[0.62]);orbitPitch=0.075;orbitDist=20;lens=35;
  }else{
    site='station';sHead=stations[0].stopS;
    light={t:0.738,yaw:0.62};orbitPitch=0.06;orbitDist=15.4;lens=44; /* 天剛黑：月台燈與窗戶都亮了，天空還有餘光 */
  }
  orbitYaw=light.yaw;
  photoSite=site;
  autoLight=light.t;
  applyPhotoTime();
  for(const button of $('tour').querySelectorAll('[data-site]'))
    button.setAttribute('aria-pressed',String(button.dataset.site===site));
  for(const p of smoke)p.s.visible=false;
  if(!['hill','castle','power'].includes(site))orbitDist*=Math.max(1,1.45/camera.aspect);
  if(site==='station'&&orbitDist>22){orbitDist=22;lens=58;} /* 直式畫面改用廣角，再往後退會被對街的屋頂擋住 */
  placeTrain();setView(0);lastZone=-1;
  camera.fov=lens;camera.updateProjectionMatrix(); /* 長鏡頭：遠山顯得更高，車身不變形 */
}
/* 開場畫面：站在月台對面拍車頭，讓火車落在選單卡片的左邊，換車時看得到 */
function titleShot(){
  const wide=camera.aspect>1.05,half=Math.tan(20*Math.PI/180)*camera.aspect,mark=wide?(1+Math.min(0.9,540/innerWidth))/2*0.88:0;
  const c=frameAt(sHead+(wide?9:13)+Math.sin(elapsed*0.12)*1.1,wide?-11.5:-8),n=frameAt(sHead-3.5,0);
  const yaw=Math.atan2(n.x-c.x,n.z-c.z)-Math.atan(mark*half),y=Math.max(terrainH(c.x,c.z)+1.3,c.y+(wide?2.3:3.4));
  camera.position.set(c.x,y,c.z);camera.lookAt(_v2.set(c.x+Math.sin(yaw)*20,n.y+(wide?2.9:1),c.z+Math.cos(yaw)*20));
  if(camera.fov!==40){camera.fov=40;camera.updateProjectionMatrix();}
  camInit=false;
}
function leavePreview(){
  previewing=false;clearInput();
  capturePending=false;$('photoStatus').textContent='';
  if(photoTime>=0)timeIdx=photoTime;
  cycle=TIMES[timeIdx].t===null;
  if(!cycle)tod=todTarget=TIMES[timeIdx].t;
  $('timeLbl').textContent=TIMES[timeIdx].n;
  $('tour').hidden=true;$('ui').classList.remove('hidden');$('ui').inert=false;
  $('start').classList.remove('gone');$('start').inert=false;
  resetTrain();lastZone=-1;setView(3);
  orbitYaw=0.77;orbitDist=15;orbitPitch=0.105;
  for(const p of smoke)p.s.visible=false;
}
$('tourOpen').onclick=()=>previewSite('station');
$('photoTime').onclick=nextPhotoTime;
$('shutter').onclick=requestPhoto;
for(const button of $('tour').querySelectorAll('[data-site]'))
  button.onclick=()=>previewSite(button.dataset.site);
$('depart').onclick=()=>{leavePreview();$('go').click();};
