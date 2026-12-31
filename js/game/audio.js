/* 即時合成音效 */
'use strict';

/* ================= audio ================= */
let ac=null,master=null,noiseBuf=null,windG=null,rainG=null,fallG=null,muted=false;
function initAudio(){if(ac)return;try{ac=new (window.AudioContext||window.webkitAudioContext)();}catch(e){return;}
  master=ac.createGain();master.gain.value=0.7;master.connect(ac.destination);
  noiseBuf=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate);const d=noiseBuf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  const loop=(type,f,q)=>{const s=ac.createBufferSource();s.buffer=noiseBuf;s.loop=true;const fl=ac.createBiquadFilter();fl.type=type;fl.frequency.value=f;fl.Q.value=q;const g=ac.createGain();g.gain.value=0;s.connect(fl).connect(g).connect(master);s.start();return g;};
  windG=loop('lowpass',380,0.7);rainG=loop('highpass',1400,0.5);fallG=loop('lowpass',880,0.4);
  const lp=ac.createBiquadFilter();lp.type='lowpass';lp.connect(master);const osc=(type,to)=>{const o=ac.createOscillator(),g=ac.createGain();o.type=type;g.gain.value=0;o.connect(g).connect(to);o.start();return {f:o.frequency,g:g.gain};};
  motor={lp:lp.frequency,a:osc('sawtooth',lp),b:osc('sawtooth',lp),c:osc('triangle',master),d:osc('sine',master),n:loop('bandpass',260,0.6).gain};}
/* 柴油引擎與馬達的持續聲音；蒸汽火車沒有。rev 是引擎轉速，比油門慢半拍 */
let motor=null,rev=0;
function updMotor(dt){
  rev=lerp(rev,throttle,1-Math.exp(-dt*0.9));if(!motor)return;
  const t=ac.currentTime,k=muted||!started||previewing?0:view===1?0.9:view===2?0.4:1/(1+camera.position.distanceTo(loco.position)/30),to=(p,v)=>p.setTargetAtTime(v,t,0.12),D=train.kind==='diesel'?k*(1+locoTun*0.6):0,E=train.kind==='electric'?k*(1+locoTun*0.6):0;
  const f=41+rev*46,pull=Math.min(1,Math.abs(throttle)+brakeAmt)*smooth(0.2,2.5,speed);
  to(motor.lp,D?170+rev*430:140);to(motor.a.f,D?f:100);to(motor.b.f,D?f*1.503:50);to(motor.a.g,D*(0.085+0.065*rev)+E*0.022);to(motor.b.g,D*(0.06+0.05*rev));to(motor.n,D*(0.03+0.07*rev));
  to(motor.c.f,120+speed*58);to(motor.d.f,70+speed*29);to(motor.c.g,E*pull*0.012);to(motor.d.g,E*pull*0.03);
}
function nburst(t,type,f,q,vol,dur,off){const s=ac.createBufferSource();s.buffer=noiseBuf;const fl=ac.createBiquadFilter();fl.type=type;fl.frequency.value=f;fl.Q.value=q;const g=ac.createGain();
  g.gain.setValueAtTime(0.0001,t);g.gain.linearRampToValueAtTime(vol,t+0.005);g.gain.exponentialRampToValueAtTime(0.0001,t+dur);s.connect(fl).connect(g).connect(master);s.start(t,off||Math.random()*1.5,dur+0.05);}
function clack(vol,onBridge){if(!ac||muted)return;const t=ac.currentTime;nburst(t,'bandpass',onBridge?900+Math.random()*300:1700+Math.random()*900,onBridge?2:4,vol*(onBridge?1.4:1),onBridge?0.14:0.07);
  const o=ac.createOscillator();o.frequency.value=onBridge?70:110+Math.random()*20;const g=ac.createGain();g.gain.setValueAtTime(vol*(onBridge?1.2:0.7),t);g.gain.exponentialRampToValueAtTime(0.0001,t+(onBridge?0.2:0.09));o.connect(g).connect(master);o.start(t);o.stop(t+0.22);}
function chuff(vol){if(!ac||muted)return;nburst(ac.currentTime,'lowpass',700+Math.random()*300,0.8,vol,0.28);}
function whistle(){if(!ac||muted)return;if(train.kind==='steam')steamWhistle();else if(train.kind==='electric'){airHorn([440,554],0,0.42);airHorn([349,440],0.46,0.75);}else airHorn([311,370,415,494,622],0,1.7);}
function airHorn(notes,at,dur){const t=ac.currentTime+at,g=ac.createGain(),fl=ac.createBiquadFilter();fl.type='lowpass';fl.frequency.value=1700;g.gain.setValueAtTime(0.0001,t);const v=0.62/notes.length;g.gain.linearRampToValueAtTime(v,t+0.06);g.gain.setValueAtTime(v,t+dur-0.12);g.gain.exponentialRampToValueAtTime(0.0001,t+dur+0.12);g.connect(fl).connect(master);
  for(const f of notes){const o=ac.createOscillator();o.type='sawtooth';o.frequency.setValueAtTime(f*0.965,t);o.frequency.linearRampToValueAtTime(f,t+0.09);o.connect(g);o.start(t);o.stop(t+dur+0.15);}}
function steamWhistle(){const t=ac.currentTime;const g=ac.createGain();const fl=ac.createBiquadFilter();fl.type='lowpass';fl.frequency.value=2400;
  g.gain.setValueAtTime(0.0001,t);g.gain.linearRampToValueAtTime(0.16,t+0.08);g.gain.setValueAtTime(0.16,t+0.75);g.gain.linearRampToValueAtTime(0.11,t+0.85);g.gain.linearRampToValueAtTime(0.16,t+0.95);g.gain.setValueAtTime(0.16,t+1.4);g.gain.exponentialRampToValueAtTime(0.0001,t+1.9);
  g.connect(fl).connect(master);for(const f of [523,659,784]){const o=ac.createOscillator();o.type='triangle';o.frequency.setValueAtTime(f*0.97,t);o.frequency.linearRampToValueAtTime(f,t+0.12);o.connect(g);o.start(t);o.stop(t+2);}
  nburst(t,'bandpass',2600,1.2,0.04,1.6,0.1);}
function ding(){if(!ac||muted)return;const t=ac.currentTime;[[880,0],[698,0.42],[587,0.84]].forEach(([f,d])=>{const o=ac.createOscillator();o.type='sine';o.frequency.value=f;const g=ac.createGain();g.gain.setValueAtTime(0.0001,t+d);g.gain.linearRampToValueAtTime(0.12,t+d+0.02);g.gain.exponentialRampToValueAtTime(0.0001,t+d+1.2);o.connect(g).connect(master);o.start(t+d);o.stop(t+d+1.3);});}
function bell(vol){if(!ac||muted)return;const t=ac.currentTime;for(const f of [1250,1880]){const o=ac.createOscillator();o.type='sine';o.frequency.value=f;const g=ac.createGain();g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(0.0001,t+0.35);o.connect(g).connect(master);o.start(t);o.stop(t+0.4);}}
function chirp(){if(!ac||muted)return;let t=ac.currentTime;const n=2+Math.floor(Math.random()*3);const base=2600+Math.random()*1500;for(let i=0;i<n;i++){const o=ac.createOscillator();o.frequency.setValueAtTime(base,t);o.frequency.exponentialRampToValueAtTime(base*1.5,t+0.07);const g=ac.createGain();g.gain.setValueAtTime(0.0001,t);g.gain.linearRampToValueAtTime(0.025,t+0.01);g.gain.exponentialRampToValueAtTime(0.0001,t+0.09);o.connect(g).connect(master);o.start(t);o.stop(t+0.1);t+=0.13+Math.random()*0.06;}}
