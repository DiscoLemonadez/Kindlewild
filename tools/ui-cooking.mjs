// Cooking with the real mouse: a squirrel, a pot on the ground, a grill, clay in the coals, and soup: node tools/ui-cooking.mjs [1|2]
import {page,done,snap,start,act,more} from './ui.mjs';
const part=process.argv[2];let bad=0;const ok=(c,t)=>{if(!c)bad++;console.log(c?'ok  ':'FAILED',t)},run=(f,a)=>page.evaluate(f,a);
await page.setViewportSize({width:1100,height:620});await start('7');
const at=await run(async()=>{const w=game.world,{newFire}=await import('./src/fire.js');game.weather.at=()=>({temp:52,rain:0,snow:0,coming:0,cloud:.4,wind:2,from:0});let p=null;
  for(let r=2;r<30&&!p;r+=1)for(let a=0;a<6.3&&!p;a+=.4){const x=game.p.x+Math.sin(a)*r,z=game.p.z+Math.cos(a)*r;if(w.bank(x,z)>6&&w.slope(x,z)<.15&&![...w.near(x,z,3.5)].length)p=[x,z]}
  game.p.x=p[0]+1.3;game.p.z=p[1]+.5;game._cover=null;game.updateEnv(0);
  window.stoke=()=>{const f=game.things.find(t=>t.type==='fire');Object.assign(f.fire,{heat:6,coals:5,pieces:[1,2,3].map(()=>({cls:'split',wet:.05,left:.6,lit:true,warm:1}))});game.touch(f)};
  game.addThing({type:'fire',x:p[0],z:p[1],fire:newFire()});stoke();for(const [k,n] of [['squirrel',1],['meat',5],['sticks',4],['mud',1],['knife',1],['pot',1]])for(let i=0;i<n;i++)game.put(k,.1);
  const pot=game.pack.find(s=>s.id==='pot');Object.assign(pot,{water:1.5,clean:false});const {n,wet,in:_,x,y,turn,id,...rest}=pot;pot.n=0;game.drop('pot',1,0,rest,p[0]+.2,p[1]+1.2);game.tidy();
  view.zoom=view.zoomTo=15;await frames(5);return p});
const pile=await run(()=>{const t=game.things.find(t=>t.type==='pile');return [t.x,t.z]}), open=async p=>{await run(async()=>{await frames(3);view.focus.set(game.p.x,game.world.height(game.p.x,game.p.z)+.6,game.p.z);view.lastFill=null;await frames(3)});const s=await run(([x,z])=>view.toScreen(x,game.world.height(x,z),z),p);await page.mouse.click(s.x,s.y,{button:'right'});await page.waitForTimeout(200)};
if(part!=='2'){
await open(at);await more();await page.locator('#ctx button.sub',{hasText:'Cook'}).first().hover();await page.waitForTimeout(250);await snap('cook-menu');await page.keyboard.press('Escape');
ok(await act(at,'Lay a grill'),'grill laid');await run(()=>stoke());ok(await act(at,'Grill the raw meat')&&await run(()=>game.count('cooked'))===5,'five pieces grilled');
}
if(part!=='1'){
if(part==='2')await run(()=>{for(const s of game.pack)if(s.id==='meat')s.n=0;game.tidy();const f=game.things.find(t=>t.fire);f.fire.grill=8;for(let i=0;i<5;i++)game.put('cooked',0)});
await run(()=>{stoke();game.put('meat',0);game.put('meat',0)});ok(await act(at,'in clay under the coals')&&await run(()=>!!game.things.find(t=>t.fire).fire.bake),'baking in the coals');await run(async()=>{stoke();view.zoom=view.zoomTo=15;await frames(8)});await snap('cook-grill');
await run(()=>{stoke();game.put('meat',0)});ok(await act(at,'Make meat soup'),'soup made');await page.waitForTimeout(300);await snap('cook-soup');
await open(pile);await snap('cook-pot');await page.keyboard.press('Escape');
await run(()=>{for(let i=0;i<5;i++){stoke();ff(12)}});ok(await act(at,'Break the clay open')&&await run(()=>game.count('cooked'))===7,'and the baked meat comes out');
const e=await run(()=>game.body.eaten);ok(await act(pile,'Eat the meat soup')&&await run(()=>game.body.eaten)>e+100,'soup eaten out of the pot on the ground');
}
console.log(bad?`${bad} FAILED`:'all well');await done();
