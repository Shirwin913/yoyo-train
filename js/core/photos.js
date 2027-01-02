/* 照片材質：地面、岩石、牆面、路面、樹皮。照片放在 js/assets/，一種兩張：顏色，和法線（紅綠）加高低（藍）。
   全部疊成兩份多層貼圖，每種材質只要記一個編號；直接點兩下開啟遊戲時瀏覽器不准另外讀圖檔，所以圖是寫在程式檔裡的 */
'use strict';

const PHOTO = (() => {
  const S = 1024;
  /* 名稱和整張照片的平均色（線性）。上色時先除以平均色，遊戲裡原本的色調才不會跑掉 */
  const LIST = { grass: [0.326, 0.240, 0.105], turf: [0.297, 0.253, 0.119], leaves: [0.299, 0.180, 0.054], rock: [0.236, 0.146, 0.082], rubble: [0.176, 0.133, 0.081], sand: [0.297, 0.163, 0.073], asphalt: [0.245, 0.228, 0.216], sett: [0.285, 0.233, 0.152],
    brick: [0.125, 0.047, 0.016], ashlar: [0.305, 0.249, 0.150], plaster: [0.415, 0.374, 0.358], slate: [0.171, 0.165, 0.145], plank: [0.080, 0.055, 0.040], pine: [0.139, 0.087, 0.051], bark: [0.128, 0.104, 0.061] };
  const names = Object.keys(LIST), gl = renderer.getContext();
  /* 一疊 n 張、邊長 size 的貼圖 */
  const stack = (format, size, n) => {
    const t = new THREE.DataTexture2DArray(null, size, size, n); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.internalFormat = format; t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; renderer.initTexture(t); return t;
  };
  const color = stack('SRGB8_ALPHA8', S, names.length), relief = stack('RGBA8', S, names.length), jobs = [];
  const unpack = async text => { const raw = atob(text), b = new Uint8Array(raw.length); for (let i = 0; i < b.length; i++) b[i] = raw.charCodeAt(i); return createImageBitmap(new Blob([b], { type: 'image/webp' }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); };
  const put = (tex, layer, img, x = 0, y = 0) => {
    renderer.state.bindTexture(gl.TEXTURE_2D_ARRAY, renderer.properties.get(tex).__webglTexture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, x, y, layer, img.width, img.height, 1, gl.RGBA, gl.UNSIGNED_BYTE, img); img.close(); renderer.state.unbindTexture();
  };
  /* js/assets/ 的檔案呼叫：解壓縮由瀏覽器在背景做，不會卡住產生地圖 */
  function add(set) { for (const k in set) set[k].forEach((text, i) => jobs.push(unpack(text).then(img => put(i ? relief : color, names.indexOf(k), img)))); }
  let leaves = null; /* 枝葉的去背小圖，畫樹冠貼圖時用 */
  const addLeaves = text => jobs.push(unpack(text).then(img => { leaves = img; }));
  const finish = t => { renderer.state.bindTexture(gl.TEXTURE_2D_ARRAY, renderer.properties.get(t).__webglTexture); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); renderer.state.unbindTexture(); };
  /* 全部放進顯示卡了 */
  let all = null; const done = () => all = all || Promise.all(jobs).then(() => { finish(color); finish(relief); });

  const GLSL = `
uniform highp sampler2DArray photoC,photoN;
${names.map((k, i) => `#define P_${k.toUpperCase()} ${i}`).join('\n')}
const vec3 PHOTO_AVG[${names.length}]=vec3[${names.length}](${names.map(k => `vec3(${LIST[k].map(v => v.toFixed(3)).join(',')})`).join(',')});
struct Photo{vec3 c;vec2 n;float h;}; /* 顏色、法線的傾斜、高低 */
float lumOf(vec3 c){return dot(c,vec3(0.3,0.6,0.1));}
Photo photoAt(int k,vec2 uv,vec2 dx,vec2 dy){vec3 n=textureGrad(photoN,vec3(uv,float(k)),dx,dy).rgb;return Photo(textureGrad(photoC,vec3(uv,float(k)),dx,dy).rgb,n.xy*2.-1.,n.z);}
Photo photoMix(Photo a,Photo b,float t){return Photo(mix(a.c,b.c,t),mix(a.n,b.n,t),mix(a.h,b.h,t));}
/* 看不出重複：where 是大片緩慢變化的亂數，每一區把照片挪到不同的位置 */
Photo photoFree(int k,vec2 uv,vec2 dx,vec2 dy,float where){
  float q=where*23.,i=floor(q),f=q-i;vec2 a=fract(sin(vec2(12.98,78.23)*(i+1.))*43.7),b=fract(sin(vec2(12.98,78.23)*(i+2.))*43.7);
  if(f<0.3)return photoAt(k,uv+a,dx,dy);if(f>0.7)return photoAt(k,uv+b,dx,dy);
  Photo A=photoAt(k,uv+a,dx,dy),B=photoAt(k,uv+b,dx,dy);return photoMix(A,B,smoothstep(0.35,0.65,f+0.24*(B.h-A.h)));
}
/* 照片的法線：dx、dy 是貼圖座標（往右、往上）在畫面上的變化，由它找出貼圖的兩個方向 */
vec3 photoNormal(vec3 n,vec3 eye,vec2 dx,vec2 dy,vec2 lean){vec3 a=dFdx(eye),b=dFdy(eye),p=cross(b,n),q=cross(n,a),T=p*dx.x+q*dy.x,B=p*dx.y+q*dy.y;return normalize(n+(T*lean.x+B*lean.y)*inversesqrt(max(max(dot(T,T),dot(B,B)),1e-12)));}
/* 把照片調成想要的平均色。keep：1 保留照片自己的色相只調明暗，0 完全換成想要的顏色 */
vec3 photoTint(Photo p,int k,vec3 want,float keep){vec3 a=PHOTO_AVG[k];return p.c*mix(want/a,vec3(lumOf(want)/lumOf(a)),keep);}
/* 岩石：三個方向投影。回傳相對於平均的深淺，g 累加世界座標的傾斜 */
vec4 rockPhoto(vec3 p,vec3 dx,vec3 dy,vec3 w,float k,float amt,inout vec3 g){
  vec4 s=vec4(0.);
  if(w.x>0.06){Photo f=photoAt(P_ROCK,p.zy*k,dx.zy*k,dy.zy*k);s+=vec4(f.c,f.h)*w.x;g.z+=f.n.x*w.x*amt;g.y-=f.n.y*w.x*amt;}
  if(w.y>0.06){Photo f=photoAt(P_ROCK,p.xz*k,dx.xz*k,dy.xz*k);s+=vec4(f.c,f.h)*w.y;g.x+=f.n.x*w.y*amt;g.z-=f.n.y*w.y*amt;}
  if(w.z>0.06){Photo f=photoAt(P_ROCK,p.xy*k,dx.xy*k,dy.xy*k);s+=vec4(f.c,f.h)*w.z;g.x+=f.n.x*w.z*amt;g.y-=f.n.y*w.z*amt;}
  s/=w.x*step(0.06,w.x)+w.y*step(0.06,w.y)+w.z*step(0.06,w.z);
  float l=lumOf(s.rgb)/lumOf(PHOTO_AVG[P_ROCK]);return vec4(mix(vec3(l),s.rgb/PHOTO_AVG[P_ROCK],0.45),s.a);
}
`;
  const bind = sh => { sh.uniforms.photoC = { value: color }; sh.uniforms.photoN = { value: relief }; };
  return { add, addLeaves, done, bind, GLSL, stack, put, unpack, finish, wait: job => jobs.push(job), get leaves() { return leaves; } };
})();
