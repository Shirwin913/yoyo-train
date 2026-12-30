/* 行車狀態、車站查詢 */
'use strict';

/* ================= simulation state ================= */
let sHead=0,speed=0,throttle=0,brakeAmt=0,auto=true,cruise=17,dwell=0,lastServed=null,curStop=null;
let tod=0.42,todTarget=0.42,timeIdx=0,cycle=false,rainOn=false,rainAmt=0,camTun=0,locoTun=0;
const TIMES=[{n:'白天',t:0.42},{n:'黃昏',t:0.715},{n:'夜晚',t:0.02},{n:'清晨',t:0.275},{n:'日夜循環',t:null}];
let view=0;const VIEWS=['第三人稱','駕駛室','車廂窗邊','電影鏡頭'];
let orbitYaw=0.77,orbitPitch=0.105,orbitDist=15,fpYaw=0,fpPitch=-0.04;
const keys={};let upHeld=false,downHeld=false,brakeHeld=false;
let chuffPhase=0,lastJoint=[],birdT=5,started=false,driverAng=0,bellT=0;
const SA=mkS(),SB=mkS(),SH=mkS();const _v=new THREE.Vector3(),_v2=new THREE.Vector3();
const cine={pos:new THREE.Vector3(),s:-1e9,fov:50,mode:''};
const camLook=new THREE.Vector3();let camInit=false,camHd=0,camLift=0;
/* 右鍵平移：注視點離火車（或取景點）多遠，方向跟著列車轉。panBack 是正在滑回原位 */
const camPan=new THREE.Vector3();let panBack=false;
function clearPan(){camPan.set(0,0,0);panBack=false;}
/* 把平移量加到注視點 v 上，h 是列車朝向；往下最多到地面 */
function panned(v,h){if(!camPan.lengthSq())return v;const y=v.y,c=Math.cos(h),s=Math.sin(h);v.x+=camPan.x*c+camPan.z*s;v.z+=camPan.z*c-camPan.x*s;v.y=Math.max(y+camPan.y,Math.min(y,groundY(v.x,v.z)+0.6));return v;}
function resetTrain(){const st=stations[0];sHead=st.stopS;speed=0;throttle=0;dwell=6;curStop=st;lastServed=null;stations.forEach(s=>s.announced=false);
  lastJoint=axleOffsets.map(o=>Math.floor((sHead-o)/18));cine.s=-1e9;camInit=false;clearPan();placeTrain();}
function placeTrain(){let s=sHead;
  for(const v of vehicles){sampleTrack(s-v.inset,SA);sampleTrack(s-v.len+v.inset,SB);
    v.g.position.addVectors(SA.p,SB.p).multiplyScalar(0.5);v.g.position.y+=0.22;_v.copy(SA.p);_v.y+=0.22;v.g.lookAt(_v);v.g.updateMatrixWorld(true);s-=v.len+v.gap;}placeCouplings();
  sampleTrack(sHead,SH);_dir.copy(SH.t);}
let departS=-1e9;function nextStation(){let best=null,bd=Infinity;for(const st of stations){const d=(((st.stopS-sHead)%L)+L)%L;if(st===lastServed&&sHead-departS<120&&(d<8||d>L-400))continue;if(d<bd){bd=d;best=st;}}
  if(!best&&stations.length){best=stations[0];bd=(((best.stopS-sHead)%L)+L)%L;if(bd<8)bd+=L;}return {st:best,d:bd};}
function upcoming(list,key,maxD){let best=null,bd=maxD;for(const o of list){const d=(((o[key]-sHead)%L)+L)%L;if(d<bd){bd=d;best=o;}}return best?{o:best,d:bd}:null;}
