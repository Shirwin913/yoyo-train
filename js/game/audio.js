/* 即時合成音效 */
'use strict';

/* ================= audio ================= */
let ac=null,master=null,noiseBuf=null,windG=null,rainG=null,muted=false;
function initAudio(){if(ac)return;try{ac=new (window.AudioContext||window.webkitAudioContext)();}catch(e){return;}
  master=ac.createGain();master.gain.value=0.7;master.connect(ac.destination);
  noiseBuf=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate);const d=noiseBuf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  const loop=(type,f,q)=>{const s=ac.createBufferSource();s.buffer=noiseBuf;s.loop=true;const fl=ac.createBiquadFilter();fl.type=type;fl.frequency.value=f;fl.Q.value=q;const g=ac.createGain();g.gain.value=0;s.connect(fl).connect(g).connect(master);s.start();return g;};
  windG=loop('lowpass',380,0.7);rainG=loop('highpass',1400,0.5);}
function nburst(t,type,f,q,vol,dur,off){const s=ac.createBufferSource();s.buffer=noiseBuf;const fl=ac.createBiquadFilter();fl.type=type;fl.frequency.value=f;fl.Q.value=q;const g=ac.createGain();
  g.gain.setValueAtTime(0.0001,t);g.gain.linearRampToValueAtTime(vol,t+0.005);g.gain.exponentialRampToValueAtTime(0.0001,t+dur);s.connect(fl).connect(g).connect(master);s.start(t,off||Math.random()*1.5,dur+0.05);}
function clack(vol,onBridge){if(!ac||muted)return;const t=ac.currentTime;nburst(t,'bandpass',onBridge?900+Math.random()*300:1700+Math.random()*900,onBridge?2:4,vol*(onBridge?1.4:1),onBridge?0.14:0.07);
  const o=ac.createOscillator();o.frequency.value=onBridge?70:110+Math.random()*20;const g=ac.createGain();g.gain.setValueAtTime(vol*(onBridge?1.2:0.7),t);g.gain.exponentialRampToValueAtTime(0.0001,t+(onBridge?0.2:0.09));o.connect(g).connect(master);o.start(t);o.stop(t+0.22);}
function chuff(vol){if(!ac||muted)return;nburst(ac.currentTime,'lowpass',700+Math.random()*300,0.8,vol,0.28);}
function whistle(){if(!ac||muted)return;const t=ac.currentTime;const g=ac.createGain();const fl=ac.createBiquadFilter();fl.type='lowpass';fl.frequency.value=2400;
  g.gain.setValueAtTime(0.0001,t);g.gain.linearRampToValueAtTime(0.16,t+0.08);g.gain.setValueAtTime(0.16,t+0.75);g.gain.linearRampToValueAtTime(0.11,t+0.85);g.gain.linearRampToValueAtTime(0.16,t+0.95);g.gain.setValueAtTime(0.16,t+1.4);g.gain.exponentialRampToValueAtTime(0.0001,t+1.9);
  g.connect(fl).connect(master);for(const f of [523,659,784]){const o=ac.createOscillator();o.type='triangle';o.frequency.setValueAtTime(f*0.97,t);o.frequency.linearRampToValueAtTime(f,t+0.12);o.connect(g);o.start(t);o.stop(t+2);}
  nburst(t,'bandpass',2600,1.2,0.04,1.6,0.1);}
function ding(){if(!ac||muted)return;const t=ac.currentTime;[[880,0],[698,0.42],[587,0.84]].forEach(([f,d])=>{const o=ac.createOscillator();o.type='sine';o.frequency.value=f;const g=ac.createGain();g.gain.setValueAtTime(0.0001,t+d);g.gain.linearRampToValueAtTime(0.12,t+d+0.02);g.gain.exponentialRampToValueAtTime(0.0001,t+d+1.2);o.connect(g).connect(master);o.start(t+d);o.stop(t+d+1.3);});}
function bell(vol){if(!ac||muted)return;const t=ac.currentTime;for(const f of [1250,1880]){const o=ac.createOscillator();o.type='sine';o.frequency.value=f;const g=ac.createGain();g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(0.0001,t+0.35);o.connect(g).connect(master);o.start(t);o.stop(t+0.4);}}
function chirp(){if(!ac||muted)return;let t=ac.currentTime;const n=2+Math.floor(Math.random()*3);const base=2600+Math.random()*1500;for(let i=0;i<n;i++){const o=ac.createOscillator();o.frequency.setValueAtTime(base,t);o.frequency.exponentialRampToValueAtTime(base*1.5,t+0.07);const g=ac.createGain();g.gain.setValueAtTime(0.0001,t);g.gain.linearRampToValueAtTime(0.025,t+0.01);g.gain.exponentialRampToValueAtTime(0.0001,t+0.09);o.connect(g).connect(master);o.start(t);o.stop(t+0.1);t+=0.13+Math.random()*0.06;}}
