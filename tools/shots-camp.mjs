import {page,base,done,snap} from './shot.mjs';
await page.goto(base+'/test.html?seed='+(process.argv[2]||7));await page.waitForFunction('window.ready',null,{timeout:60000});
await page.evaluate(()=>{
 window.go=(b0,b1)=>{const w=g.world;let best;for(let r=0;r<110;r+=2)for(let a=0;a<6.3;a+=.2){const x=g.p.x+Math.sin(a)*r,z=g.p.z+Math.cos(a)*r,b=w.bank(x,z);if(!best&&b>b0&&b<b1&&w.open(x,z)>.3)best=[x,z]}if(best){g.p.x=best[0];g.p.z=best[1]}g.p.dir=1;g._cover=null;g.updateEnv(0);v.focus.y=-99;v.tiles.forEach(t=>v.dropTile(t));v.tiles.clear();step(8,.2)};});
await page.evaluate(()=>{go(4,7)});await snap('b1');
// camp with every prop, late evening
await page.evaluate(()=>{const {x,z}=g.p; const T=(o)=>g.addThing(o);
 const f={pieces:[{cls:'twigs',wet:.1,left:.6,lit:true,warm:0},{cls:'sticks',wet:.1,left:.7,lit:true,warm:0},{cls:'split',wet:.1,left:.7,lit:true,warm:0},{cls:'split',wet:.1,left:.7,lit:true,warm:0}],coals:3,heat:11,smoke:1,wind:2,banked:false,stones:0,stoneHeat:0,everLit:true};
 T({type:'fire',x:x+1.3,z:z-.6,fire:f});T({type:'hut',x:x-1.6,z:z-2.4,rot:.9,ribs:3,lattice:2,debris:8,bed:3,bedWet:0,door:0,debrisWet:0});T({type:'hut',x:x-3,z:z+1.6,rot:2.2,ribs:2,lattice:1,debris:3,bed:2,bedWet:0,door:0,debrisWet:0});
 T({type:'pile',x:x+3.2,z:z-1.6,items:[{id:'split',n:14,wet:.1},]});T({type:'pile',x:x+3.4,z:z+.4,items:[{id:'round',n:5,wet:.1}]});T({type:'tarp',x:x+.6,z:z+3.6,rot:.3,bed:3,bedWet:0});T({type:'trunk',kind:'snag',x:x+5,z:z-4,rot:.6,scale:1,rounds:4,limbs:2,poles:0,boughs:0,wet:.1});
 g.t=22.3*60;g.weather.days[0]={...g.weather.day(0),spells:[],cloudy:.1};g.weather.day(1).spells=[];g.weather.day(1).cloudy=.1;g.p.dir=2;g.sitting=true;g.updateEnv(0);step(12,.12)});await snap('b2');
await page.evaluate(()=>{g.t=20.4*60;g.sitting=false;g.updateEnv(0);step(6,.1)});await snap('b3');
await done();
