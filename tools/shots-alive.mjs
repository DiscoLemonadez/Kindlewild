// Pictures of the living details: node tools/shots-alive.mjs <out folder> [marks cold birds squirrel bugs open...]
import {page,base,done} from './shot.mjs'; import fs from 'fs';
const out=process.argv[2]||'/tmp/alive',want=process.argv.slice(3);fs.mkdirSync(out,{recursive:true});
await page.goto(base+'/test.html?seed='+(process.env.SEED||7));await page.waitForFunction('window.ready',null,{timeout:60000});
await page.evaluate(()=>{window.sky={cloud:.2,rain:0,wind:4};const real=g.weather.at.bind(g.weather);g.weather.at=t=>({...real(t),...sky});
  window.find=(b0,b1,open)=>{for(let r=0;r<150;r+=2)for(let a=0;a<6.3;a+=.2){const x=g.p.x+Math.sin(a)*r,z=g.p.z+Math.cos(a)*r,b=g.world.bank(x,z),o=g.world.open(x,z);if(b>b0&&b<b1&&(open<0?o<-open:o>open))return[x,z]}return[g.p.x,g.p.z]};
  window.go=([x,z],h,zoom=18,dir=.8)=>{g.t=h*60;Object.assign(g.p,{x,z,dir});g._cover=null;g.updateEnv(0);v.focus.y=-99;v.zoom=v.zoomTo=zoom;v.look=null;v.lookAt=-1e9;v.sight.forget();step(4,.1)};});
const ALL={
  marks:()=>{const s=find(9,30,.5);go(s,14);const [x,z]=s;for(let k=0;k<14;k++)for(let u=0;u<14;u+=.2)g.marks.tread(x+u-3,z+Math.sin(u*.6)*1.2+(k%3)*.12,.2);for(let k=0;k<5;k++)g.marks.chips(x+2.5,z-2.4,.3);g.addThing({type:'stump',kind:'spruce',x:x+2.5,z:z-2.4,scale:1});g.marks.ash(x+1.5,z+3,1);v.lastFill=null;step(4,.1)},
  cold:()=>{go(find(9,30,.5),7.5,15);sky={cloud:.9,rain:0,wind:3,temp:-2};g.updateEnv(0);g.body.shiver=80;g.body.worn.jacket=.8;g.body.worn.shirt=.3;g.body.feet=.9;step(90,.05)},
  birds:()=>{go(find(9,60,-.4),14,24);step(4,.1);const t=v.alive.tree(null,3,17);window.info=!!t;if(t)v.alive.burst(t);step(13,.06);const b=v.alive.birds.filter(b=>b.life>0&&b.g.visible);window.info=b.map(b=>{const s=v.toScreen(b.x,b.y,b.z);return[s.x|0,s.y|0]})},
  squirrel:()=>{go(find(9,60,.3),14,16);step(4,.1);const A=v.alive;for(let k=0;k<60&&!A.squirrel.on;k++){const a=A.tree(null,2,14),b=a&&A.tree(a,2,10,a.x,a.z);if(b)A.dash(a,b)}window.info=A.squirrel.on;step(46,.06);const q=A.squirrel,o=v.toScreen(q.x,g.world.height(q.x,q.z)+q.up,q.z);window.info=[q.phase,o.x|0,o.y|0]},
  bugs:()=>{sky={cloud:.2,rain:0,wind:1,temp:14};go(find(.5,2,-2),20.3,20);v.alive.waterWait=0;step(50,.1);window.info=v.alive.water},
  gale:()=>{sky={cloud:.8,rain:0,wind:13,coming:.9};go(find(9,60,.4),15,24);step(60,.1)},
};
for(const n in ALL){if(want.length&&!want.includes(n))continue;await page.evaluate(`(${ALL[n]})()`);console.log(n,JSON.stringify(await page.evaluate('window.info')));await page.screenshot({path:`${out}/${n}.jpg`,type:'jpeg',quality:92,timeout:120000});}
await done();
