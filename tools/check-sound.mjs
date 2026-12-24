// Renders what the player hears in six places to /tmp/heard-*.wav, faster than real time, and prints how loud each is, how that is spread over low, middle and high,
// and how many knocks and pops stand out each second.
import fs from 'fs';import {page,base,done} from './shot.mjs';
await page.goto(base+'/style.css');
const places={noon:{},still:{quiet:1},dawn:{hour:6},stream:{bank:0},windy:{wind:11},rain:{rain:1},night:{dark:1,light:0,hour:23,heat:8},roaring:{heat:13,wind:1},crackling:{heat:6,wind:1},dying:{heat:1.8,wind:1},nofire:{wind:1},crackling24m:{heat:6,wind:1,at:24},roaring12m:{heat:13,wind:1,at:12},roaring24m:{heat:13,wind:1,at:24},crackling12m:{heat:6,wind:1,at:12},dying12m:{heat:1.8,wind:1,at:12},ending:{heat:9,left:.08,wind:1},fading:{heat:13,wind:1,fades:1},swapped:{heat:13,wind:1,swaps:1},storm:{heat:15,wind:11,rain:1},goesout:{heat:1.8,wind:1,dies:20},music:{only:1},nightmusic:{only:1,dark:1,light:0,hour:23}},pick=process.argv[2]?process.argv[2].split(','):Object.keys(places);
for(const k of pick){
  const r=await page.evaluate(async([o,base,alone])=>{let z=7;Math.random=()=>{z=z+0x6D2B79F5|0;let t=Math.imul(z^z>>>15,1|z);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};const R=44100,L=40,off=new OfflineAudioContext(2,R*L,R);window.AudioContext=function(){return off};off.resume2=off.resume.bind(off);
    const {Sound}=await import(base+'/src/audio.js'),s=new Sound();s.music=!o.quiet&&!alone;if(alone){const set=s.set;s.set=function(b,v,t){set.call(this,b,b===this.fire||b===this.roar?v:0,t)}}const f=window.realFetch||=window.fetch.bind(window);window.fetch=u=>f(base+'/'+u);s.start();if(o.only)s.out.gain.value=0;
    for(let i=0;i<400&&!['birds','stream','wind','rain','fire'].every(k=>s[k].ready);i++)await new Promise(r=>setTimeout(r,25));
    const g={env:{weather:{wind:o.wind??2.5,rain:o.rain||0,coming:0},light:o.light??1,dark:o.dark,fireThing:o.heat?{x:o.at||1.4,z:0,fire:{heat:o.heat,pieces:[{lit:true,left:o.left??1,wet:.1,cls:'sticks'}]}}:null},_cover:{bank:o.bank??60},hour:o.hour??13,p:{x:0,z:0},moving:0};
    for(let t=.1;t<L-.1;t+=.1)off.suspend(t).then(()=>{if(o.fades)g.env.fireThing.fire.heat=13*(1-t/L);if(o.swaps&&Math.abs(t%6-3)<.05)g.env.fireThing={x:t%12<6?6:1.4,z:0,fire:{heat:t%12<6?2:13,pieces:[{lit:true,left:o.left??1,wet:.1,cls:'sticks'}]}};if(o.dies&&t>o.dies&&g.env.fireThing){const f=g.env.fireThing.fire;f.pieces[0].lit=false;f.heat=Math.max(.2,f.heat-.05)}s.update(g,20,{},.1);off.resume2()});s.update(g,20,{},.1);
    const b=await off.startRendering(),a=b.getChannelData(0),c=b.getChannelData(1);let e=0,p=0,j=0;const from=R*8;for(let i=from;i<a.length;i++){e+=a[i]*a[i];p=Math.max(p,Math.abs(a[i]));j=Math.max(j,Math.abs(a[i]-a[i-1]))}
    const q=new Int16Array(a.length*2);for(let i=0;i<a.length;i++){q[2*i]=Math.max(-1,Math.min(1,a[i]))*32767;q[2*i+1]=Math.max(-1,Math.min(1,c[i]))*32767}
    const u=new Uint8Array(q.buffer);let t='';for(let i=0;i<u.length;i+=32768)t+=String.fromCharCode(...u.subarray(i,i+32768));return {db:20*Math.log10(Math.sqrt(e/(a.length-from))),p,j,raw:btoa(t)}},[places[k],base,process.argv[3]==='alone']);
  const d=Buffer.from(r.raw,'base64'),h=Buffer.alloc(44);h.write('RIFF',0);h.writeUInt32LE(36+d.length,4);h.write('WAVEfmt ',8);h.writeUInt32LE(16,16);h.writeUInt16LE(1,20);h.writeUInt16LE(2,22);h.writeUInt32LE(44100,24);h.writeUInt32LE(176400,28);h.writeUInt16LE(4,32);h.writeUInt16LE(16,34);h.write('data',36);h.writeUInt32LE(d.length,40);
  // One-pole filters are enough to tell a rumble from a hiss. A knock is 5 ms well above the 100 ms before it.
  const x=new Int16Array(d.buffer,d.byteOffset,d.length/2),W=220,sum=[0,0,0],env=[];let lo=0,mi=0,e=0,m=0,knocks=0,last=-99;
  for(let i=44100*8;i<x.length/2;i++){const v=x[2*i]/32768;lo+=.035*(v-lo);mi+=.35*(v-mi);const b=[lo,mi-lo,v-mi];b.forEach((y,j)=>sum[j]+=y*y);e+=(v-lo)**2;if(++m===W){env.push(e/W);e=m=0}}
  for(let i=20;i<env.length;i++){const a=env.slice(i-20,i).sort((a,b)=>a-b)[10];if(env[i]>a*8&&i-last>8){knocks++;last=i}}
  const db=v=>(10*Math.log10(v/(x.length/2-44100*8))).toFixed(0);
  fs.writeFileSync(`/tmp/heard-${k}.wav`,Buffer.concat([h,d]));console.log(k.padEnd(11),`average ${r.db.toFixed(1)} dB, peak ${r.p.toFixed(3)}, biggest step ${r.j.toFixed(3)}, low/mid/high ${sum.map(db).join('/')}, ${(knocks/32).toFixed(1)} knocks a second`)}
await done();
