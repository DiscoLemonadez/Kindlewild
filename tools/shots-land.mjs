import {page,base,done,snap} from './shot.mjs';
await page.goto(base+'/test.html?seed='+(process.argv[2]||7));await page.waitForFunction('window.ready',null,{timeout:60000});
await page.evaluate(()=>step(3,.3));await snap('a1');
// go to the stream
await page.evaluate(()=>{const w=g.world;let best;for(let r=0;r<90;r+=2)for(let a=0;a<6.3;a+=.2){const x=g.p.x+Math.sin(a)*r,z=g.p.z+Math.cos(a)*r,b=w.bank(x,z);if(!best&&b>1&&b<2.5)best=[x,z]}g.p.x=best[0];g.p.z=best[1];g.p.dir=1;g._cover=null;g.updateEnv(0);v.focus.y=-99;v.tiles.forEach(t=>v.dropTile(t));v.tiles.clear();let t=performance.now();step(1);console.log('tiles ms',performance.now()-t,v.tiles.size);step(8,.2)});
await snap('a2');
console.log(await page.evaluate(()=>JSON.stringify(v.r.info.render)));
await done();
