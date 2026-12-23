// Pictures of the wild land: forest, creek and the zoomed-out view. node tools/shots-wild.mjs [seed] [name ...]
import {page,base,done,snap} from './shot.mjs';
const seed=process.argv[2]||7,all={forest:[15,25,30,90],creek:[15,22,-.5,1.5],bank:[15,15,1,2.5],far:[14,54,20,60],low:[20.6,27,2,5],rain:[16,25,2,6]},want=process.argv.slice(3).length?process.argv.slice(3):Object.keys(all);
await page.setViewportSize({width:1120,height:630});
await page.goto(base+'/test.html?seed='+seed);await page.waitForFunction('window.ready',null,{timeout:60000});
for(const n of want){console.log(n,await page.evaluate(([n,[hour,zoom,b0,b1]])=>{
  const w=g.world;window.home=window.home||{...g.p};let best;for(let r=0;r<120&&!best;r+=1.5)for(let a=0;a<6.3;a+=.1){const x=home.x+Math.sin(a)*r,z=home.z+Math.cos(a)*r,b=w.bank(x,z);if(b>b0&&b<b1){best=[x,z];break}}
  if(best){g.p.x=best[0];g.p.z=best[1]}g.p.dir=1;g.t=hour*60;const d=g.weather.day(0);Object.assign(d,{cloudy:n==='rain'?1:.1,spells:n==='rain'?[{from:12,hours:9,rate:1}]:[]});g.fuel.fine=n==='rain'?.8:.1;
  g._cover=null;g.updateEnv(0);v.zoom=v.zoomTo=zoom;v.farness=zoom>38?1:0;v.farWanted=v.farness;v.focus.y=-99;v.look=null;const t=performance.now();v.stream(true);v.tiles.size<9&&v.stream(true);step(6,.15);
  const f=performance.now();v.frame(.01);v.r.getContext().finish();
  return [best,'tris',v.r.info.render.triangles,'calls',v.r.info.render.calls,'tiles',v.tiles.size,'frame',(performance.now()-f|0)+'ms'].join(' ')},[n,all[n]]));await snap('w_'+n)}
await done();
