/* 共用小工具：數學函式、亂數、噪聲 */
'use strict';

const $=id=>document.getElementById(id);
const clamp=(x,a,b)=>x<a?a:x>b?b:x;
const lerp=(a,b,t)=>a+(b-a)*t;
const smooth=(e0,e1,x)=>{const t=clamp((x-e0)/(e1-e0),0,1);return t*t*(3-2*t);};
function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
function makeNoise(rand){
  const a=new Uint8Array(256);for(let i=0;i<256;i++)a[i]=i;
  for(let i=255;i>0;i--){const j=Math.floor(rand()*(i+1));const t=a[i];a[i]=a[j];a[j]=t;}
  const p=new Uint8Array(512);for(let i=0;i<512;i++)p[i]=a[i&255];
  const v=new Float32Array(256);for(let i=0;i<256;i++)v[i]=rand();
  return (x,y,oct)=>{let s=0,amp=1,f=1,n=0;for(let o=0;o<oct;o++){
    const X=x*f+o*17.3,Y=y*f-o*9.1,xi=Math.floor(X),yi=Math.floor(Y),xf=X-xi,yf=Y-yi,u=xf*xf*(3-2*xf),w=yf*yf*(3-2*yf);
    const l=p[xi&255],r=p[(xi+1)&255],j=yi&255,k=(yi+1)&255,A=v[p[l+j]],B=v[p[r+j]],C=v[p[l+k]],D=v[p[r+k]];
    s+=amp*(A+(B-A)*u+(C-A)*w+(A-B-C+D)*u*w);n+=amp;amp*=0.5;f*=2.03;}return s/n;};
}
