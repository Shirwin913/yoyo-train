/* 繪圖器、場景、攝影機與主要燈光 */
'use strict';

/* ================= renderer / scene ================= */
/* 遊戲開不起來時，在開始畫面說明原因，並收起沒有作用的按鈕 */
function cannotPlay(why){$('qual').textContent=why;$('start').classList.add('off');$('ui').classList.add('hidden');}
const renderer=(()=>{
  try{return new THREE.WebGLRenderer({antialias:true});}
  catch(e){
    cannotPlay(typeof THREE==='undefined'?'3D 引擎沒有下載成功，遊戲無法開始。請確認網路連線，再重新整理頁面。'
      :'這個瀏覽器目前不能顯示 3D 畫面，遊戲無法開始。請改用 Chrome 或 Edge 開啟；如果還是不行，到瀏覽器設定搜尋「圖形加速」，打開後重新啟動瀏覽器。');
    throw e;
  }
})();
renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
renderer.setSize(innerWidth,innerHeight);
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
$('app').appendChild(renderer.domElement);
const scene=new THREE.Scene();
scene.fog=new THREE.Fog(0xcfe9f7,250,1300);
const camera=new THREE.PerspectiveCamera(60,innerWidth/innerHeight,0.1,4200);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});
const hemi=new THREE.HemisphereLight(0xbcd4ee,0x4a4030,0.2);scene.add(hemi);
const sun=new THREE.DirectionalLight(0xffffff,0.9);
sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
{const c=sun.shadow.camera;c.left=-90;c.right=90;c.top=90;c.bottom=-90;c.near=10;c.far=1000;}
sun.shadow.bias=-0.0004;sun.shadow.normalBias=0.05;scene.add(sun);scene.add(sun.target);
const moonL=new THREE.DirectionalLight(0x8fa8ff,0);scene.add(moonL);scene.add(moonL.target);
