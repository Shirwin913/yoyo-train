/* 主迴圈：駕駛邏輯、動畫、鏡頭 */
'use strict';

/* ================= main loop ================= */
const auroraMat=new THREE.ShaderMaterial({uniforms:{t:{value:0},op:{value:0}},vertexShader:'varying vec2 vU;uniform float t;void main(){vU=uv;vec3 p=position;p.z+=sin(uv.x*9.0+t*0.4)*60.0+sin(uv.x*23.0-t*0.7)*20.0;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0);}',
  fragmentShader:'varying vec2 vU;uniform float t,op;void main(){float a=pow(1.0-vU.y,1.4)*smoothstep(0.0,0.12,vU.y)*(0.55+0.45*sin(vU.x*40.0+t*1.3+sin(vU.x*7.0+t)*3.0));a*=smoothstep(0.0,0.12,vU.x)*(1.0-smoothstep(0.88,1.0,vU.x));vec3 c=mix(vec3(0.2,1.0,0.55),vec3(0.7,0.35,1.0),vU.y);gl_FragColor=vec4(c*a*op,1.0);}',
  transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,fog:false,side:THREE.DoubleSide});const aurora=new THREE.Mesh(new THREE.PlaneGeometry(2800,700,96,1),auroraMat);aurora.position.set(0,1050,-1500);skyGroup.add(aurora);let auroraOp=0;
const rainbow=new THREE.Group();[0xff4b4b,0xffa53b,0xffef5a,0x6be36b,0x5ab0ff,0x6a6aff,0xb36bff].forEach((c,i)=>{rainbow.add(new THREE.Mesh(new THREE.RingGeometry(560-i*9,569-i*9,64,1,0,Math.PI),new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:0,depthWrite:false,fog:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending})));});scene.add(rainbow);
function updScenery(dt){WATER_TEX.offset.x=(WATER_TEX.offset.x+dt*0.004)%1;WATER_TEX.offset.y=(WATER_TEX.offset.y+dt*0.0025)%1;baseNR(camera.position.x,camera.position.z);auroraOp=lerp(auroraOp,smooth(0.55,0.9,nightF)*(1-rainAmt)*smooth(0.25,0.65,NORD),1-Math.exp(-dt*1.5));auroraMat.uniforms.op.value=auroraOp*1.15;auroraMat.uniforms.t.value=elapsed;aurora.visible=auroraOp>0.01;fallTex.offset.y=((fallTex.offset.y-dt*1.4)%1+1)%1;for(const f of falls)f.mist.forEach((m,i)=>m.scale.setScalar(9+Math.sin(elapsed*1.3+i)*2));mistMat.opacity=0.3*(0.4+0.6*dayF);foamMat.color.copy(fallMat.color);fallMat.color.setScalar((0.10+0.85*dayF)*(1-0.3*rainAmt));
  if(flies){flyMat.opacity=smooth(0.45,0.9,nightF)*(1-rainAmt);if(flyMat.opacity>0.01){const p=flies.geometry.attributes.position,b=flies.userData.base;for(let i=0;i<p.count;i++){p.array[i*3]=b[i*3]+Math.sin(elapsed*0.6+i*1.7)*0.8;p.array[i*3+1]=b[i*3+1]+Math.sin(elapsed*0.9+i)*0.5;p.array[i*3+2]=b[i*3+2]+Math.cos(elapsed*0.5+i*2.3)*0.8;}p.needsUpdate=true;}}
  if(rainbowT>0)rainbowT-=dt;const ro=Math.min(1,rainbowT/6)*dayF*(1-rainAmt*0.7)*0.12;rainbow.visible=ro>0.005;if(rainbow.visible){rainbow.position.set(camera.position.x-sunDir.x*1100,camera.position.y-60,camera.position.z-sunDir.z*1100);rainbow.lookAt(camera.position.x,camera.position.y-60,camera.position.z);rainbow.children.forEach(m=>m.material.opacity=ro);}}
let last=performance.now(),uiT=0,elapsed=0;
let frameN=0,errShown=false;function showErr(m){try{const el=$('err');el.style.display='block';el.textContent=String(m).slice(0,700);}catch(_){}}
addEventListener('error',e=>{if(e&&e.message)showErr('錯誤：'+e.message);});
function frame(now){requestAnimationFrame(frame);try{frameBody(now);}catch(e){if(!errShown){errShown=true;console.error(e);showErr('錯誤：'+(e&&e.message));}try{renderer.render(scene,camera);}catch(_){}}
  if(frameN===40||frameN===160){try{const gl=renderer.getContext();const W=gl.drawingBufferWidth,H=gl.drawingBufferHeight;const px=new Uint8Array(4);let white=0,n=0,same=0,f0=-1;
    for(let yy=1;yy<6;yy++)for(let xx=1;xx<6;xx++){gl.readPixels(Math.floor(W*xx/6),Math.floor(H*yy/6),1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);n++;const k=px[0]+px[1]+px[2];if(k>=720)white++;if(f0<0)f0=k;if(Math.abs(k-f0)<6)same++;}
    if(white>=n-2||(same===n&&f0>650))showErr('偵測到畫面全白。請更新顯示卡驅動程式或瀏覽器後再試。');}catch(_){}}
  if(++frameN===45){try{const bad=(renderer.info.programs||[]).filter(p=>p.diagnostics&&!p.diagnostics.runnable);if(bad.length){const d=bad[0].diagnostics;const log=((d.fragmentShader&&d.fragmentShader.log)||(d.vertexShader&&d.vertexShader.log)||d.programLog||'').slice(0,300);
    showErr('著色器錯誤：'+log);}}catch(_){}}}
function frameBody(now){let dt=(now-last)/1000;last=now;dt=clamp(dt,0,0.05);elapsed+=dt;
  if(cycle)tod=(tod+dt/240)%1;else{const df=(((todTarget-tod)%1)+1)%1;if(df>0.0005)tod=(tod+Math.min(df,dt*0.15))%1;}
  rainAmt=clamp(rainAmt+(rainOn?dt:-dt)*0.35,0,1);
  const up=keys.KeyW||keys.ArrowUp||upHeld,dn=keys.KeyS||keys.ArrowDown||downHeld,br=keys.Space||brakeHeld;
  let T=throttle,Bk=0;
  if(previewing){T=0;Bk=1;}else if(auto){
    if(up)cruise=clamp(cruise+dt*4,5,28);if(dn)cruise=clamp(cruise-dt*4,5,28);
    if(dwell>0){if(started)dwell-=dt;T=0;Bk=1;if(dwell<=0){lastServed=curStop;departS=sHead;curStop=null;const ns=nextStation();if(started)whistle();toast('🚂 發車！下一站：'+ns.st.name+'站',3);for(let i=0;i<8;i++)setTimeout(()=>puff(1.4),i*80);}}
    else{const ns=nextStation();const rem=ns.d;let vdes=cruise;
      if(rem<600&&!ns.st.announced){ns.st.announced=true;toast('🔔 即將抵達 '+ns.st.name+'站',3);}
      const vStop=Math.sqrt(2*0.6*Math.max(0,rem-0.3));vdes=Math.min(vdes,Math.max(vStop,rem>0.5?1.0:0));if(rem<0.5)vdes=0;
      /* 進站：算出剛好停在停車點前 0.2 m 所需的減速度，並補償坡度與阻力 */
      const need=speed*speed/(2*Math.max(rem-0.2,0.02));
      if(rem<0.25){T=0;Bk=1;}
      else if(need>0.4){T=0;Bk=need>0.5?clamp((need+throttle*1.25-0.012*speed-0.0011*speed*speed-SH.t.y*4.5)/2.6,0,1):0;}
      else if(speed>vdes+0.25){T=0;Bk=clamp((speed-vdes)*0.7,0.15,1);}else{T=clamp((vdes-speed)*0.45+0.12+Math.max(0,SH.t.y)*6,0,1);Bk=0;}
      if(rem<0.6&&speed<0.2){speed=0;dwell=9;curStop=ns.st;ns.st.announced=false;ding();toast('🚉 '+ns.st.name+'站 到了 · 停靠片刻',4);}}
    throttle=lerp(throttle,T,1-Math.exp(-dt*3));T=throttle;
  }else{
    if(up)throttle=clamp(throttle+dt*0.5,0,1);if(dn)throttle=clamp(throttle-dt*0.5,0,1);T=throttle;
    if(speed>0.05)dwell=0; /* 手動開走就取消停站倒數 */
    const ns=nextStation();if(ns.st&&ns.d<500&&!ns.st.announced){ns.st.announced=true;toast('🔔 前方 '+ns.st.name+'站 · 剩 '+Math.round(ns.d)+' m',3);}
    if(ns.st&&ns.d<10&&speed<0.05&&curStop!==ns.st){curStop=ns.st;ding();toast('🚉 '+ns.st.name+'站 · 停得漂亮！',3);}
    if(curStop&&speed>3){lastServed=curStop;departS=sHead;curStop.announced=false;curStop=null;}
  }
  if(br){Bk=1;if(auto)T=0;}brakeAmt=Bk;
  /* climb：陡坡（約 21% 以上）依動力補足爬坡力，避免卡在半路 */
  const grade=SH.t.y,climb=T*Math.max(0,grade*4.5-0.95);let acc=T*1.25+climb-Bk*2.6-0.012*speed-0.0011*speed*speed-grade*4.5;if(speed<0.01&&acc<0)acc=0;
  speed=started?Math.max(0,speed+acc*dt):0;const ds=speed*dt;sHead+=ds;placeTrain();
  cabNeedles[0].rotation.z=-2.35+4.7*brakeAmt;
  cabNeedles[1].rotation.z=-2.35+4.7*throttle;
  cabNeedles[2].rotation.z=-2.35+4.7*Math.min(1,speed*3.6/120);
  for(const w of wheels)w.g.rotation.x+=ds/w.r;driverAng+=ds/0.85;
  for(const R of rodSet){const th=driverAng+R.ph;const py=0.85+0.32*Math.cos(th),pz=0.95+0.32*Math.sin(th);R.coupling.position.set(R.x,py,pz);
    const yc=1.05,dy=yc-py,zc=pz+Math.sqrt(2.1*2.1-dy*dy);R.main.position.set(R.x2,(py+yc)/2,(pz+zc)/2);R.main.rotation.x=-Math.atan2(yc-py,zc-pz);
    R.cross.position.set(R.x2,yc,zc);const pl=Math.max(3.42-zc,0.02);R.piston.position.set(R.x2,yc,zc+pl/2);R.piston.scale.z=pl;}
  const hi=idxOf(sHead);locoTun=TUL[hi];const onBridge=BR[hi]>0.5;
  const prevPh=chuffPhase;chuffPhase+=ds/(2*Math.PI*0.85)*2;
  if(Math.floor(chuffPhase)!==Math.floor(prevPh)&&speed>0.3){const strength=0.25+T;chuff((0.04+0.22*T*Math.min(1,0.5+speed/12))*(1+locoTun*0.8));puff(strength);if(T>0.3)puff(strength);if(speed<5&&T>0.2)steamCyl();}
  if(speed<0.3){
    idleSteam(dt);
  }
  if(ac){for(let k=0;k<axleOffsets.length;k++){const j=Math.floor((sHead-axleOffsets[k])/18);if(j!==lastJoint[k]){lastJoint[k]=j;if(speed>1)clack((0.05+Math.min(0.12,speed/200))*(view===2?1.4:1)*(1+locoTun*0.6),BR[idxOf(sHead-axleOffsets[k])]>0.5);}}
    const wv=muted?0:clamp(0.015+speed/28*0.14,0,0.2)*(view===1?1.5:1)*(1+locoTun*1.5);windG.gain.setTargetAtTime(wv,ac.currentTime,0.3);rainG.gain.setTargetAtTime(muted?0:rainAmt*0.22*(1-camTun),ac.currentTime,0.5);
    birdT-=dt;if(birdT<0){birdT=3+Math.random()*8;if(dayF>0.6&&rainAmt<0.2&&locoTun<0.2)chirp();}}
  /* crossings */
  bellT-=dt;let ringing=false;
  for(const cr of crossings){let dc=(((cr.s-sHead)%L)+L)%L;if(dc>L/2)dc-=L;const active=dc<150&&dc>-TRAIN_LEN-6;cr.active=active;cr.down=clamp(cr.down+(active?dt:-dt)*0.6,0,1);const e=cr.down*cr.down*(3-2*cr.down);
    for(const a of cr.arms)a.arm.rotation.x=a.s*(Math.PI/2)*0.97*(1-e);const fl=active?(Math.floor(elapsed*2.4)%2):-1;cr.lamps.forEach((m,i)=>m.emissiveIntensity=fl<0?0:((i%2)===fl?1.6:0.05));
    if(active&&Math.hypot(camera.position.x-cr.x,camera.position.z-cr.z)<260)ringing=true;}
  if(ringing&&bellT<0){bellT=0.42;bell(0.05);}
  for(const st of stations){if(!st.red)continue;const red=dwell>0&&curStop===st;st.red.emissiveIntensity=red?1.4:0.05;st.green.emissiveIntensity=red?0.05:1.2;}
  updSmoke(dt,dayF*(1-rainAmt*0.4)+0.15);
  for(const m of mills)m.rotation.z+=dt*0.6;
  for(const fl of flocks){fl.a+=fl.sp*dt;const cx=fl.cx+Math.cos(fl.a)*fl.R,cz=fl.cz+Math.sin(fl.a)*fl.R;const hd=Math.atan2(-Math.sin(fl.a)*fl.sp,Math.cos(fl.a)*fl.sp);
    for(const b of fl.birds){b.g.position.set(cx+b.o[0],fl.cy+b.o[1]+Math.sin(elapsed+b.ph)*2,cz+b.o[2]);b.g.rotation.y=hd+Math.PI/2;const f=Math.sin(elapsed*9+b.ph)*0.6;b.wl.rotation.z=f;b.wr.rotation.z=-f;}}
  for(const b of balloons){b.a+=b.sp*dt;b.g.position.set(Math.cos(b.a)*b.R,b.y+Math.sin(elapsed*0.3+b.ph)*4,Math.sin(b.a)*b.R);}
  for(const b of boats){b.m.position.y=waterY+Math.sin(elapsed*1.2+b.ph)*0.12;b.m.rotation.set(Math.sin(elapsed*0.9+b.ph)*0.04,b.ry+Math.sin(elapsed*0.1+b.ph)*0.3,Math.sin(elapsed+b.ph)*0.05);}
  drawClock(tod);updScenery(dt);

  /* camera */
  const lp=loco.position;const hd=Math.atan2(_dir.x,_dir.z);
  if(previewing&&photoFocus){
    const r=orbitDist*Math.cos(orbitPitch);
    camera.position.set(photoFocus.x+r*Math.sin(orbitYaw),photoFocus.y+orbitDist*Math.sin(orbitPitch),photoFocus.z+r*Math.cos(orbitYaw));
    camera.position.y=Math.max(camera.position.y,groundY(camera.position.x,camera.position.z)+1.65);
    camera.lookAt(photoFocus);
  }else if(view===0||view===3){
    if(locoTun>0.45){const f=frameAt(sHead+17,0.6);_v.set(f.x,f.y+3.3,f.z);if(!camInit){camPos.copy(_v);camLook.copy(lp);camInit=true;}camPos.lerp(_v,1-Math.exp(-dt*5));camLook.lerp(_v2.set(lp.x,lp.y+2.6,lp.z),1-Math.exp(-dt*8));camera.position.copy(camPos);camera.lookAt(camLook);cine.s=-1e9;}
    else if(view===0){const tgt=_v2.set(lp.x,lp.y+2.35,lp.z);if(!camInit)camHd=hd;let dh=hd-camHd;dh=Math.atan2(Math.sin(dh),Math.cos(dh));camHd+=dh*(1-Math.exp(-dt*2.2));const y=camHd+orbitYaw;_v.set(Math.sin(y)*Math.cos(orbitPitch),Math.sin(orbitPitch),Math.cos(y)*Math.cos(orbitPitch)).multiplyScalar(orbitDist).add(tgt);let need=Math.max(terrainH(_v.x,_v.z),waterY)+2.2-_v.y;if(zoneArr&&zoneArr[idxOf(sHead)]===1)need=Math.max(need,lp.y+14*smooth(11,20,Math.abs(Math.sin(y-hd))*orbitDist)-_v.y);need=Math.max(0,need);if(!camInit){camLift=need;camInit=true;}camLift=lerp(camLift,need,1-Math.exp(-dt*(need>camLift?5:1.2)));_v.y+=camLift;const fl=terrainH(_v.x,_v.z)+0.6;if(_v.y<fl)_v.y=fl;camera.position.copy(_v);
      if(previewing&&photoSite==='mountain')tgt.y+=0.202*orbitDist*Math.cos(orbitPitch);
      camera.lookAt(tgt);}
    else{if(sHead-cine.s>70||!camInit){const ub=upcoming(bridges,'mid',520),ut=upcoming(tunnels,'s0',420);const r=Math.random();
        if(ub&&ub.d>70&&r<0.55){const f=frameAt(ub.o.mid,(Math.random()<0.5?1:-1)*(35+Math.random()*45));const g=Math.max(terrainH(f.x,f.z),waterY);cine.pos.set(f.x,g+3+Math.random()*10,f.z);cine.s=ub.o.mid;cine.fov=50;}
        else if(ut&&ut.d>50&&r<0.8){const f=frameAt(ut.o.s0-28,(Math.random()<0.5?1:-1)*(9+Math.random()*8));cine.pos.set(f.x,Math.max(terrainH(f.x,f.z),f.y)+2.5+Math.random()*3,f.z);cine.s=ut.o.s0-10;cine.fov=45;}
        else{cine.s=sHead+110+Math.random()*90;sampleTrack(cine.s,SA);const hl=Math.hypot(SA.t.x,SA.t.z);let side=Math.random()<0.5?1:-1;const aerial=Math.random()<0.3;let dist=aerial?30+Math.random()*30:12+Math.random()*22;
          if(!aerial&&zoneArr&&zoneArr[idxOf(cine.s)]===1){dist=8+Math.random()*6;if(stations.some(st=>Math.abs(((cine.s-st.sc)%L+1.5*L)%L-L/2)<50))side=-1;} /* 在鎮上站在房子和軌道之間，才不會被牆擋住 */
          const x=SA.p.x+(-SA.t.z/hl)*dist*side,z=SA.p.z+(SA.t.x/hl)*dist*side;cine.pos.set(x,Math.max(terrainH(x,z),waterY)+(aerial?35+Math.random()*30:2+Math.random()*6),z);cine.fov=aerial?50:35+Math.random()*25;}
        camera.fov=cine.fov;camera.updateProjectionMatrix();camInit=true;camLook.copy(lp);}
      camera.position.copy(cine.pos);camLook.lerp(_v2.set(lp.x,lp.y+2.5,lp.z),1-Math.exp(-dt*4));camera.lookAt(camLook);}}
  else{const veh=view===1?loco:vehicles[2].g;const bob=Math.sin(elapsed*9)*0.012*Math.min(1,speed/8)+Math.sin(elapsed*2.3)*0.006*Math.min(1,speed/8);
    if(view===1)_v.set(0.4,4.0+bob,-3.96);else _v.set(0.3,2.55+bob,0.7);veh.localToWorld(_v);camera.position.copy(_v);
    _v2.set(Math.sin(fpYaw)*Math.cos(fpPitch),Math.sin(fpPitch),Math.cos(fpYaw)*Math.cos(fpPitch)).transformDirection(veh.matrixWorld);camera.lookAt(_v.add(_v2));}
  nearest(camera.position.x,camera.position.z);const ct=(NT_d<4.5&&camera.position.y<TP[NT_i*3+1]+7)?TUL[NT_i]:0;camTun=lerp(camTun,ct,1-Math.exp(-dt*6));
  updTown(dt);updGrass();updLOD();applyEnv();updEnv(dt);updRain(dt);
  skyGroup.position.copy(camera.position);
  {const c=snapShadow(lp);sun.target.position.copy(c);sun.position.copy(c).addScaledVector(sunDir,450);}moonL.target.position.copy(lp);moonL.position.copy(lp).addScaledVector(sunDir,-300);
  uiT-=dt;if(uiT<0){uiT=0.1;const kmh=speed*3.6;$('spd').innerHTML=Math.round(kmh)+'<small>km/h</small>';$('thrBar').style.width=(throttle*100)+'%';$('thrTxt').textContent='動力 '+Math.round(throttle*100)+'%';
    $('brk').style.opacity=brakeAmt>0.1&&speed>0.05?1:0;
    const mins=Math.floor(tod*1440);$('clockTxt').textContent='🕰️ '+String(Math.floor(mins/60)).padStart(2,'0')+':'+String(mins%60).padStart(2,'0')+(locoTun>0.5?' · 🚇 隧道中':onBridge?' · 🌉 過橋中':'')+(zoneArr&&zoneArr[hi]?' · '+ZN[zoneArr[hi]]:'');if(zoneArr&&zoneArr[hi]!==lastZone){if(lastZone>=0&&zoneArr[hi])toast('✨ 進入'+ZN[zoneArr[hi]],3);lastZone=zoneArr[hi];}
    $('modeTxt').textContent=auto?(dwell>0?'🤖 停靠中 · '+Math.ceil(dwell)+' 秒後發車':'🤖 自動駕駛 · 巡航 '+Math.round(cruise*3.6)+' km/h（W/S 調整）'):'🕹️ 手動駕駛';
    const ns=nextStation();if(dwell>0&&curStop){$('nsLabel').textContent='目前停靠';$('nsName').textContent='🚉 '+curStop.name+'站';}
    else if(ns.st){$('nsLabel').textContent='下一站';$('nsName').textContent=ns.st.name+'站 · '+(ns.d>=1000?(ns.d/1000).toFixed(1)+' km':Math.round(ns.d)+' m');}
    drawMinimap();}
  if(toastT>0){toastT-=dt;if(toastT<=0)$('toast').classList.remove('show');}
  if(vnT>0){vnT-=dt;if(vnT<=0)$('viewName').classList.remove('show');}
  renderFrame();
  if(capturePending)capturePhoto();
}
const routeParams=new URLSearchParams(location.search);
const routeSeed=routeParams.get('seed');
genWorld(/^\d{1,6}$/.test(routeSeed)?Number(routeSeed):Math.floor(Math.random()*999999));
resetTrain();setView(3);if(routeParams.has('photo'))previewSite(routeParams.get('photo'));$('viewName').classList.remove('show');
if(POST)POST.resize();
requestAnimationFrame(frame);
/* 除錯與測試用的入口 */
window.__T={genWorld,resetTrain,get world(){return world},get stations(){return stations},get bridges(){return bridges},get tunnels(){return tunnels},get crossings(){return crossings},get fields(){return fields},
  set sHead(v){sHead=v;placeTrain();},get sHead(){return sHead},get L(){return L},setView,set tod(v){tod=v;todTarget=v;},set auto(v){auto=v},set speed(v){speed=v},get renderer(){return renderer},get loco(){return loco},camera,frameAt,terrainH};
