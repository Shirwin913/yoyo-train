/* 繪圖器、場景、攝影機與主要燈光 */
'use strict';

/* ================= renderer / scene ================= */
const renderer=new THREE.WebGLRenderer({antialias:true});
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
