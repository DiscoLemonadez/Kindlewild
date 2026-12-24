// Blazes and fog: node tools/shots-nav.mjs <out folder> [near play fog night]. The map: tools/ui-map.mjs.
import {page,base,done} from './shot.mjs'; import fs from 'fs';
const out=process.argv[2]||'/tmp/nav',want=process.argv.slice(3),on=n=>!want.length||want.includes(n);fs.mkdirSync(out,{recursive:true});
const S=+process.env.SCALE||1; if(S!==1){const s=await page.context().newCDPSession(page);await s.send('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:S,mobile:false});}
await page.goto(base+'/test.html?seed='+(process.env.SEED||7));await page.waitForFunction('window.ready',null,{timeout:60000});
const snap=n=>page.screenshot({path:`${out}/${n}.jpg`,type:'jpeg',quality:92,timeout:120000});
await page.evaluate(()=>{
  const real=g.weather.at.bind(g.weather),moon=g.weather.moon.bind(g.weather);window.sky={cloud:.2,fog:0,wind:2,rain:0};g.weather.at=t=>({...real(t),snow:0,...sky});g.weather.moon=t=>({...moon(t),light:0});
  // Three trees with room round them, one of each kind.
  const all=[...g.world.near(g.p.x,g.p.z,90)].filter(o=>['spruce','birch','snag'].includes(o.kind)&&!o.gone);
  window.trees=['spruce','birch','snag'].map(k=>all.filter(o=>o.kind===k&&o.scale>.8).map(o=>[all.reduce((n,q)=>n+(q!==o&&Math.hypot(q.x-o.x,q.z-o.z)<4),0)+Math.hypot(o.x-g.p.x,o.z-g.p.z)/60,o]).sort((a,b)=>a[0]-b[0])[0]?.[1]).filter(Boolean);
  window.stand=(o,d=1.6)=>{const b=v.back,k=Math.hypot(b.x,b.z);g.p.x=o.x+b.x/k*d+b.z/k*.9;g.p.z=o.z+b.z/k*d-b.x/k*.9;g.p.dir=Math.atan2(o.x-g.p.x,o.z-g.p.z);g._cover=null;g.updateEnv(0)};
  window.at=(h,z)=>{g.t=h*60;g.updateEnv(0);v.zoom=v.zoomTo=z;v.look=null;v.lookAt=-1e9;v.airAt=-1e9;v.focus.y=-99;step(5,.4)};
});
if(on('near')||on('play')) await page.evaluate(async()=>{const {menuFor}=await import('./src/actions.js');for(const o of trees){stand(o);g.order(menuFor(g,o,[o],[]).flatMap(m=>m.entries).find(e=>e.label==='Cut a blaze'));let i=0;while((g.current||g.queue.length)&&i++<4000)g.update(.05)}});
const kinds=await page.evaluate(()=>trees.map(o=>o.kind));
for(const [i,k] of kinds.entries()){ if(on('near')){await page.evaluate(i=>{stand(trees[i]);at(15,8)},i);await snap('blaze-near-'+k);} if(on('play')){await page.evaluate(i=>{stand(trees[i],4);at(15,24)},i);await snap('blaze-play-'+k);} }
if(on('fog')) for(const [n,h,fog] of [['clear',7.5,0],['fog',7.5,.95],['fog-late',10,.5],['fog-first',5,.9]]) { await page.evaluate(([h,fog])=>{g.t=(24+h)*60;sky.fog=fog;sky.cloud=.35;sky.wind=1;const b=window.spot||(window.spot={x:g.p.x,z:g.p.z});g.p.x=b.x;g.p.z=b.z;g._cover=null;at(24+h,30);step(3,.4)},[h,fog]);await snap('morning-'+n); }
if(on('night')) { await page.evaluate(()=>{sky.fog=.9;at(24.5,26)});await snap('fog-night'); }
await done();
