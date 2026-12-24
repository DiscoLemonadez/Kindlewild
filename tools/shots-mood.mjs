// One camp in every kind of light: node tools/shots-mood.mjs <out folder> [names...]. Names: dawn noon golden dusk night moon rain rainnight stream wide
import {page,base,done} from './shot.mjs'; import fs from 'fs';
const out=process.argv[2]||'/tmp/mood',want=process.argv.slice(3);fs.mkdirSync(out,{recursive:true});
const ALL={dawn:[7.2,.15,0],noon:[13,.3,0],golden:[19.6,.15,0],dusk:[21.6,.2,0],night:[25,.6,0],moon:[24.6,.05,0,1],rain:[16,.95,.7],rainnight:[23.4,.95,.7],stream:[14,.3,0,0,'stream'],wide:[19.3,.2,0,0,'wide']};
await page.goto(base+'/test.html?seed='+(process.env.SEED||7));await page.waitForFunction('window.ready',null,{timeout:60000});
await page.evaluate(()=>{
  const w=g.world,at=(b0,b1,open)=>{for(let r=0;r<110;r+=2)for(let a=0;a<6.3;a+=.2){const x=g.p.x+Math.sin(a)*r,z=g.p.z+Math.cos(a)*r,b=w.bank(x,z);if(b>b0&&b<b1&&w.open(x,z)>open)return[x,z]}return[g.p.x,g.p.z]};
  window.spots={camp:at(9,14,.25),stream:at(1.5,3,0)};
  window.go=([x,z])=>{g.p.x=x;g.p.z=z;g._cover=null;g.updateEnv(0);v.focus.y=-99;v.tiles.forEach(t=>v.dropTile(t));v.tiles.clear()};
  go(spots.camp);const {x,z}=g.p,T=o=>g.addThing(o),L=(cls,left)=>({cls,wet:.1,left,lit:true,warm:0});
  T({type:'fire',x:x+1.5,z:z-.4,fire:{pieces:[L('twigs',.6),L('sticks',.7),L('split',.7),L('split',.7)],coals:3,heat:11,smoke:1,wind:2,banked:false,stones:0,stoneHeat:0,everLit:true}});
  T({type:'hut',x:x-1.8,z:z-2.6,rot:.9,ribs:3,lattice:2,debris:8,bed:3,bedWet:0,door:0,debrisWet:0});
  T({type:'leanto',x:x-2.6,z:z+2.6,rot:.5,span:3.2,side:1,ribs:2,thatch:8,bed:3,bedWet:0,a:{kind:'stick',x:x-2.6-Math.sin(.5)*1.6,z:z+2.6-Math.cos(.5)*1.6},b:{kind:'stick',x:x-2.6+Math.sin(.5)*1.6,z:z+2.6+Math.cos(.5)*1.6}});
  T({type:'pile',x:x+3.2,z:z-1.8,items:[{id:'split',n:14,wet:.1}]});T({type:'pile',x:x+3.6,z:z+.6,items:[{id:'round',n:5,wet:.1}]});
  const real=g.weather.at.bind(g.weather),moon=g.weather.moon.bind(g.weather);window.sky=null;g.weather.at=t=>({...real(t),...(sky||{})});g.weather.moon=t=>sky&&sky.moon?{phase:.5,full:1,alt:.7,az:2.2,light:1}:{...moon(t),light:0};
});
for(const n in ALL){ if(want.length&&!want.includes(n))continue;const [h,cloud,rain,moon,where]=ALL[n];
  await page.evaluate(([h,cloud,rain,moon,where])=>{sky={cloud,rain,wind:rain?6:2.5,moon};g.fuel.fine=rain?.95:.12;g.t=h*60+(h<10?1440:0);g.p.dir=where==='stream'?1:.9;g.sitting=h>20&&!rain&&!where;go(where==='stream'?spots.stream:[spots.camp[0],spots.camp[1]]);v.zoom=v.zoomTo=where==='wide'?44:25;v.look=null;v.lookAt=-1e9;step(9,.15)},[h,cloud,rain,moon,where]);
  await page.screenshot({path:`${out}/${n}.jpg`,type:'jpeg',quality:92,timeout:120000}); }
await done();
