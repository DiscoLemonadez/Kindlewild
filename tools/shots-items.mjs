// Everything that can be placed, dropped or carried, side by side: node tools/shots-items.mjs <out folder> [set.light ...]. Sets: small food big fire
import {page,base,done} from './shot.mjs'; import fs from 'fs';
const out=process.argv[2]||'/tmp/items',want=process.argv.slice(3);fs.mkdirSync(out,{recursive:true});
const LIGHT={noon:13,golden:19.6,night:25},ALL=['small.noon','food.noon','big.noon','small.golden','big.golden','small.night','fire.noon','fire.night'];
await page.goto(base+'/test.html?seed=7');await page.waitForFunction('window.ready',null,{timeout:60000});
await page.evaluate(()=>{
  const w=g.world;let best=[g.p.x,g.p.z],most=-1;for(let r=0;r<70;r+=2)for(let a=0;a<6.3;a+=.3){const x=g.p.x+Math.sin(a)*r,z=g.p.z+Math.cos(a)*r,b=w.bank(x,z),o=w.open(x,z);if(b>8&&b<20&&o>most){most=o;best=[x,z]}}
  g.p.x=best[0];g.p.z=best[1];g.p.dir=.785;
  const real=g.weather.at.bind(g.weather),moon=g.weather.moon.bind(g.weather);g.weather.at=t=>({...real(t),cloud:.2,rain:0,wind:2.5});g.weather.moon=t=>({...moon(t),light:0});
  const [X,Z]=best,L=(cls,left)=>({cls,wet:.3,left,lit:true,warm:0}),pile=(id,n=1)=>({type:'pile',items:[{id,n,wet:.1,water:0}]});
  const blaze=(more={})=>({type:'fire',fire:{pieces:[L('twigs',.6),L('sticks',.7),L('split',.7)],coals:3,heat:9,smoke:1.6,wind:0,banked:false,stones:0,stoneHeat:0,everLit:true,...more}});
  const S={small:[...['axe','knife','saw','ferro','pot','steel','bottle','bag','blanket','tarp','lamp','barkpot','bowdrill','figure','stoneknife','hatchet'].map(i=>pile(i)),pile('cord',2),pile('roots',3),pile('digstick'),pile('shovel')],
    food:[...['hare','squirrel','grayling','fish','bigfish'].map(i=>pile(i)),...['meat','fillet','cooked','cookfish','berries','cranberries','hips','innerbark','pemmican','strips','bark','grass','curls','chert','slate','sandstone','flake','twigs'].map(i=>pile(i,3)),pile('boughs',2),pile('debris',2)],
    big:[{type:'pit',depth:2},{type:'pit',depth:3,seep:true},{type:'cairn'},{type:'trap',trap:'snare'},{type:'trap',trap:'deadfall',n:0},{type:'trap',trap:'basket'},{type:'bed',rot:.3,bed:3,bedWet:0},{type:'bed',rot:.3,bed:0,logs:2,slats:2,bedWet:0},{type:'stump',kind:'birch',scale:1},{type:'pack',rot:.4,items:[]}],fire:[blaze()]};
  let put=[];window.lay=(set,night)=>{put.forEach(t=>g.removeThing(t));put=[];const wide=set==='big'?1.9:1.0,cols=set==='big'?4:7,sx=1/Math.SQRT2;
    // Rows run across the screen, away from him.
    const r=v.back,rx=r.z,rz=-r.x,k=Math.hypot(rx,rz)||1;S[set].forEach((o,i)=>{const a=((i%cols)-(cols-1)/2)*wide,b=(set==='big'?1.3:.9)+Math.floor(i/cols)*wide*.95,x=X+rx/k*a-r.x/k*b,z=Z+rz/k*a-r.z/k*b;put.push(g.addThing({...structuredClone(o),x,z}))});
    if(set==='big')put.push(g.addThing({type:'tarp',x:X-r.x/k*8.4,z:Z-r.z/k*8.4,rot:Math.atan2(rx,rz),span:3,side:0,bed:0,a:{kind:'stick',x:X-r.x/k*8.4-rx/k*1.5,z:Z-r.z/k*8.4-rz/k*1.5},b:{kind:'stick',x:X-r.x/k*8.4+rx/k*1.5,z:Z-r.z/k*8.4+rz/k*1.5}}));
    if(night&&set!=='fire')put.push(g.addThing({...blaze(),x:X+rx/k*3.6-r.x/k*2.6,z:Z+rz/k*3.6-r.z/k*2.6}));
    g.p.dir=Math.atan2(-r.x,-r.z)};
});
for(const n of ALL){ if(want.length&&!want.includes(n))continue;const [set,light]=n.split('.');
  await page.evaluate(([set,h])=>{g.t=h*60;step(1,.05);lay(set,h>21);v.zoom=v.zoomTo=set==='big'?20:set==='fire'?9:8.2;v.look=null;v.lookAt=-1e9;step(set==='fire'?26:7,.12)},[set,LIGHT[light]]);
  await page.screenshot({path:`${out}/${n.replace('.','-')}.jpg`,type:'jpeg',quality:92,timeout:120000}); }
await done();
