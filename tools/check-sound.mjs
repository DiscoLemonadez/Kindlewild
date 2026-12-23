// Renders what the player hears in six places to /tmp/heard-*.wav, faster than real time, and prints how loud each is.
import fs from 'fs';import {page,base,done} from './shot.mjs';
await page.goto(base+'/style.css');
const places={noon:{},still:{quiet:1},dawn:{hour:6},stream:{bank:0},windy:{wind:11},rain:{rain:1},night:{dark:1,light:0,hour:23,heat:8},music:{only:1},nightmusic:{only:1,dark:1,light:0,hour:23}},pick=process.argv[2]?process.argv[2].split(','):Object.keys(places);
for(const k of pick){
  const r=await page.evaluate(async([o,base])=>{const R=44100,L=40,off=new OfflineAudioContext(2,R*L,R);window.AudioContext=function(){return off};off.resume2=off.resume.bind(off);
    const {Sound}=await import(base+'/src/audio.js'),s=new Sound();s.music=!o.quiet;const f=window.realFetch||=window.fetch.bind(window);window.fetch=u=>f(base+'/'+u);s.start();if(o.only)s.out.gain.value=0;
    for(let i=0;i<400&&!['birds','stream','wind','rain','fire'].every(k=>s[k].ready);i++)await new Promise(r=>setTimeout(r,25));
    const g={env:{weather:{wind:o.wind??2.5,rain:o.rain||0,coming:0},light:o.light??1,dark:o.dark,fireThing:o.heat?{x:1,z:1,fire:{heat:o.heat}}:null},_cover:{bank:o.bank??60},hour:o.hour??13,p:{x:0,z:0},moving:0};
    for(let t=.1;t<L-.1;t+=.1)off.suspend(t).then(()=>{s.update(g,20,{},.1);off.resume2()});s.update(g,20,{},.1);
    const b=await off.startRendering(),a=b.getChannelData(0),c=b.getChannelData(1);let e=0,p=0,j=0;const from=R*8;for(let i=from;i<a.length;i++){e+=a[i]*a[i];p=Math.max(p,Math.abs(a[i]));j=Math.max(j,Math.abs(a[i]-a[i-1]))}
    const q=new Int16Array(a.length*2);for(let i=0;i<a.length;i++){q[2*i]=Math.max(-1,Math.min(1,a[i]))*32767;q[2*i+1]=Math.max(-1,Math.min(1,c[i]))*32767}
    const u=new Uint8Array(q.buffer);let t='';for(let i=0;i<u.length;i+=32768)t+=String.fromCharCode(...u.subarray(i,i+32768));return {db:20*Math.log10(Math.sqrt(e/(a.length-from))),p,j,raw:btoa(t)}},[places[k],base]);
  const d=Buffer.from(r.raw,'base64'),h=Buffer.alloc(44);h.write('RIFF',0);h.writeUInt32LE(36+d.length,4);h.write('WAVEfmt ',8);h.writeUInt32LE(16,16);h.writeUInt16LE(1,20);h.writeUInt16LE(2,22);h.writeUInt32LE(44100,24);h.writeUInt32LE(176400,28);h.writeUInt16LE(4,32);h.writeUInt16LE(16,34);h.write('data',36);h.writeUInt32LE(d.length,40);
  fs.writeFileSync(`/tmp/heard-${k}.wav`,Buffer.concat([h,d]));console.log(k.padEnd(11),`average ${r.db.toFixed(1)} dB, peak ${r.p.toFixed(3)}, biggest step ${r.j.toFixed(3)}`)}
await done();
