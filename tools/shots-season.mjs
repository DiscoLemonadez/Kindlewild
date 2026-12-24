// The year closing in, seen at one camp: node tools/shots-season.mjs <out folder> [names...] (ZOOM=14 for a closer look). Sets game.season and the falling snow by hand.
// Names: frost turning fallen dusting snowfall winter winterlow winternight snownight freezeup lead closed hole grey embers
import {page,base,done} from './shot.mjs'; import fs from 'fs';
const out=process.argv[2]||'/tmp/season',want=process.argv.slice(3);fs.mkdirSync(out,{recursive:true});
// day, hour, cloud, snow falling, season, where
const ALL={
 frost:[20,8.6,.05,0,{frost:1,leaves:.75,bloom:.7}],turning:[24,15,.2,0,{leaves:.55,bloom:.45}],fallen:[45,14.5,.3,0,{leaves:0,bloom:0,berries:0}],
 dusting:[48,14,.35,0,{snow:.02,leaves:0,bloom:0,berries:0,frost:.5}],snowfall:[60,14,.9,.9,{snow:.12,leaves:0,bloom:0,berries:0,ice:.03}],winter:[75,14.3,.1,0,{snow:.38,leaves:0,bloom:0,berries:0,ice:.2}],winterlow:[75,16.6,.1,0,{snow:.38,leaves:0,bloom:0,berries:0,ice:.2}],
 winternight:[75,22,.05,0,{snow:.38,leaves:0,bloom:0,berries:0,ice:.2},'camp',1],snownight:[75,20,.8,.7,{snow:.3,leaves:0,bloom:0,berries:0,ice:.2}],grey:[80,13,1,0,{snow:.3,leaves:0,bloom:0,berries:0,ice:.2}],
 embers:[24,20,.3,0,{}],hole:[80,14,.1,0,{snow:.1,ice:.3,leaves:0,bloom:0,berries:0},'hole'],
 freezeup:[50,14,.2,0,{snow:.01,ice:.015,leaves:.05,bloom:0,berries:0,frost:.4},'stream'],lead:[62,14,.2,0,{snow:.12,ice:.08,leaves:0,bloom:0,berries:0},'stream'],closed:[80,14,.1,0,{snow:.3,ice:.3,leaves:0,bloom:0,berries:0},'stream'],
};
await page.goto(base+'/test.html?seed='+(process.env.SEED||7));await page.waitForFunction('window.ready',null,{timeout:60000});
await page.evaluate(()=>{
  const w=g.world,at=(b0,b1,open)=>{for(let r=0;r<110;r+=2)for(let a=0;a<6.3;a+=.2){const x=g.p.x+Math.sin(a)*r,z=g.p.z+Math.cos(a)*r,b=w.bank(x,z);if(b>b0&&b<b1&&w.open(x,z)>open)return[x,z]}return[g.p.x,g.p.z]};
  window.spots={camp:at(9,14,.25),stream:at(.8,2,0)};
  window.go=([x,z])=>{g.p.x=x;g.p.z=z;g._cover=null;g.updateEnv(0);v.focus.y=-99};
  const [x,z]=spots.camp,T=o=>g.addThing(o),L=(cls,left)=>({cls,wet:.1,left,lit:true,warm:0});
  for(let i=0;i<70;i++){const a=i/70*6.283;g.marks.tread(x+Math.cos(a)*3.1+Math.sin(a*3)*.5,z+Math.sin(a)*2.6,.9)}
  for(let i=0;i<60;i++)g.marks.tread(x+3+i*.2,z+1.5+Math.sin(i*.12)*1.4,.9);
  T({type:'fire',x:x+1.5,z:z-.4,fire:{pieces:[L('twigs',.6),L('sticks',.7),L('split',.7),L('split',.7)],coals:3,heat:11,smoke:.6,wind:2,banked:false,stones:0,stoneHeat:0,everLit:true}});
  T({type:'hut',x:x-1.8,z:z-2.6,rot:.9,ribs:3,lattice:2,debris:8,bed:3,bedWet:0,door:0,debrisWet:0});
  T({type:'leanto',x:x-2.6,z:z+2.6,rot:.5,span:3.2,side:1,ribs:2,thatch:8,bed:3,bedWet:0,a:{kind:'stick',x:x-2.6-Math.sin(.5)*1.6,z:z+2.6-Math.cos(.5)*1.6},b:{kind:'stick',x:x-2.6+Math.sin(.5)*1.6,z:z+2.6+Math.cos(.5)*1.6}});
  T({type:'pile',x:x+3.2,z:z-1.8,items:[{id:'split',n:14,wet:.1}]});T({type:'pile',x:x+3.6,z:z+.6,items:[{id:'round',n:5,wet:.1}]});T({type:'pile',x:x+2.2,z:z+2.4,items:[{id:'sticks',n:9,wet:.1}]});
  const [sx,sz]=spots.stream;let best=[sx,sz],deep=0;for(let i=0;i<400;i++){const a=i*2.4,r=Math.sqrt(i)*.3,h=w.height(sx+Math.cos(a)*r,sz+Math.sin(a)*r);if(h<-.25&&h<deep){deep=h;best=[sx+Math.cos(a)*r,sz+Math.sin(a)*r];if(h<-.4)break}}window.hole=best;spots.hole=[best[0]+.5,best[1]+1.2];
  const real=g.weather.at.bind(g.weather);window.sky={};g.weather.at=t=>({...real(t),...sky});g.weather.moon=t=>sky.moon?{phase:.5,full:1,alt:.7,az:2.2,light:1}:{phase:0,full:0,alt:.5,az:2,light:0};
});
for(const n in ALL){ if(want.length&&!want.includes(n))continue;const [day,hour,cloud,snow,season,where='camp',moon]=ALL[n];
  await page.evaluate(([n,day,hour,cloud,snow,season,where,moon,zoom])=>{sky={cloud,rain:0,snow,coming:0,wind:3,moon};g.fuel.fine=.12;g.t=day*1440+hour*60;v.zoomTo=zoom;v.zoom=zoom;Object.assign(g.season,{frost:0,snow:0,ice:0,leaves:1,bloom:1,berries:1},season);
    {const f=g.things.find(t=>t.type==='fire').fire;f.pieces.forEach(p=>p.lit=n!=='embers');f.heat=n==='embers'?2:11}
    if(n==='hole'&&!window.cut){window.cut=g.addThing({type:'icehole',x:hole[0],z:hole[1]})}
    g.p.dir=where==='stream'?1:.9;g.sitting=/night/.test(n);go(spots[where]);v.look=null;v.year=null;v.lookAt=-1e9;v.sunAim=null;v.snowShown=undefined;step(8,.15)},[n,day,hour,cloud,snow,season,where,moon,+(process.env.ZOOM||25)]);
  await page.screenshot({path:`${out}/${n}.jpg`,type:'jpeg',quality:92,timeout:120000}); }
await done();
