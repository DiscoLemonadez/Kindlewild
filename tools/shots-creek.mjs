// Three stretches of the same creek, then one from farther out.
import {page,base,done,snap} from './shot.mjs';
await page.goto(base+'/test.html?seed='+(process.argv[2]||7));await page.waitForFunction('window.ready',null,{timeout:60000});
for(const [i,dz] of [[1,0],[2,45],[3,-60]]){await page.evaluate(([i,dz])=>{const w=g.world,z=g.p.z+(i===1?0:dz);let x=0,b=1e9;for(let q=-90;q<90;q+=.5){const d=w.bank(g.p.x+q,z);if(d>1&&d<3&&Math.abs(q)<b){b=Math.abs(q);x=q}}g.p.x+=x;g.p.z=z;g.p.dir=1;g._cover=null;g.updateEnv(0);v.focus.y=-99;v.tiles.forEach(t=>v.dropTile(t));v.tiles.clear();if(i===3)v.zoom=v.zoomTo=46;step(5,.3)},[i,dz]);await snap('k'+i)}
await done();
