// Plays the shelter update in the real page: a bough lean-to by mouse, a fire along its open side, a night's sleep under it, saving, and picks that cannot work.
import {page,done,snap,start,act} from './ui.mjs';
const fail=[],check=(name,ok,more='')=>{console.log(ok?'PASS':'FAIL',name,more);if(!ok)fail.push(name)};
await start('3');
const pair=await page.evaluate(async()=>{const S=await import('./src/shelter.js');window.S=S;let best;const all=S.anchorsNear(game,game.p.x,game.p.z,40);
  for(const a of all)for(const b of all)if(a.id<b.id&&!S.whyNot(game,'leanto',a,b)){const t=S.between('leanto',a,b);if(S.blockedBy(game,t,-3.4,3.4))continue;const r=Math.hypot(t.x-game.p.x,t.z-game.p.z);if(!best||r<best.r)best={r,a,b,x:t.x,z:t.z,rot:t.rot}}
  const v=S.across(best);game.p.x=best.x+v.x*2;game.p.z=best.z+v.z*2;game._cover=null;for(const [k,n] of [['pole',1],['cord',1],['sticks',4]])game.give(k,n,.1);game.updateEnv(0);
  for(const d of [0,1,2]){game.weather.day(d).spells=[];}
  view.zoom=view.zoomTo=15;view.focus.set(game.p.x,game.world.height(game.p.x,game.p.z)+.6,game.p.z);view.lastFill=null;await frames(6);return best});
const on=(o,up=.4)=>page.evaluate(([o,up])=>view.toScreen(o.x,game.world.height(o.x,o.z)+up,o.z),[o,up]);
const line=()=>page.evaluate(()=>document.getElementById('tie').hidden?'':document.getElementById('tie').innerText.replace(/\n/g,' | '));
let s=await on(pair.a);await page.mouse.move(s.x,s.y);await page.mouse.click(s.x,s.y,{button:'right'});await page.locator('#ctx button',{hasText:'Lash one end'}).first().click();
// a tree that is out of reach says why
const bad=await page.evaluate(async a=>{await frames(3);const o=S.anchorsNear(game,a.x,a.z,7).find(o=>o.id!==a.id&&S.whyNot(game,'leanto',a,o));return o&&{...o,why:S.whyNot(game,'leanto',a,o)}},pair.a);
if(bad){const q=await on(bad);await page.mouse.move(q.x,q.y);await page.waitForTimeout(500);check('a bad pick says why',(await line()).length>0,bad.why+' -> '+await line());await snap('us1')}
s=await on(pair.b);await page.mouse.move(s.x,s.y);await page.waitForTimeout(400);await page.mouse.click(s.x,s.y);await page.evaluate(()=>idle());
const T=()=>page.evaluate(()=>{const t=game.things.find(t=>t.type==='leanto');return t&&JSON.parse(JSON.stringify(t))});
const t0=await T();check('ridgepole is up',!!t0);
await act([t0.x,t0.z],'Lean ribs down');await act([t0.x,t0.z],'Lean more ribs');
for(let i=0;i<4;i++){await page.evaluate(()=>{game.pack=game.pack.filter(s=>s.id!=='pole');game.give('boughs',1,.1)});await act([t0.x,t0.z],'Thatch it')}
await page.evaluate(()=>{const t=game.things.find(t=>t.type==='leanto');t.thatch=8;t.bed=4;game.touch(t);game.t=22*60;game.body.tired=70;});
const t=await T();check('thatched',t.thatch===8&&t.ribs===2);
const env=await page.evaluate(async()=>{const t=game.things.find(t=>t.type==='leanto'),v=S.across(t),k=-t.side*1.3;const at=S.bedSpot(t);game.p.x=at.x;game.p.z=at.z;game.updateEnv(0);const none=game.env.fire;
  const f=game.addThing({type:'fire',x:t.x+v.x*k,z:t.z+v.z*k,fire:{pieces:[1,2,3].map(()=>({cls:'split',wet:.05,left:1,lit:true,warm:0})),coals:4,heat:11,smoke:0,wind:2,banked:false,stones:0,stoneHeat:0,everLit:true}});
  game.updateEnv(0);const open=game.env.fire,back=game.env.roof.back;const F=await import('./src/fire.js');return {none,open,back,plain:F.fireWatts(f.fire,Math.max(.9,Math.hypot(f.x-game.p.x,f.z-game.p.z)))}});
check('the wall throws heat back',env.open>env.plain*1.2,JSON.stringify(env));
await page.evaluate(()=>frames(12));await snap('us2');
console.log('feel',await page.evaluate(()=>document.querySelector('#feel li').textContent));
await page.keyboard.press('b');await page.waitForTimeout(400);console.log((await page.locator('#panel').innerText()).replace(/\n/g,' / ').slice(-900,-500));await page.keyboard.press('b');
await page.evaluate(()=>{game.lieDown(game.things.find(t=>t.type==='leanto'));game.sleep({});const r=Math.random;Math.random=()=>.99;ff(60);Math.random=r});check('asleep under it',await page.evaluate(()=>game.asleep&&game.env.roof.rain>.8));
let n=0;while(n++<12&&!await page.evaluate(()=>{ff(60);if(!game.asleep&&game.day<2)game.sleep({});return game.day>1||!!game.over}));
console.log('morning',await page.evaluate(()=>[game.day,game.hour.toFixed(1),game.body.core.toFixed(1),JSON.stringify(game.over),said()].join(' ')));check('alive in the morning',await page.evaluate(()=>!game.over));
await page.evaluate(()=>{if(game.lying)game.getUp();localStorage.setItem('boreal-run-v1',JSON.stringify(game.serialize()));window.game=null});
await page.reload();await page.waitForSelector('.go');await page.click('text=Continue');await page.waitForFunction('window.game&&view.g===game');await page.waitForTimeout(1200);
check('lean-to is still there after loading',(await T())?.thatch===8);await snap('us3');
console.log(fail.length?'FAILED: '+fail.join(', '):'all good');await done();process.exit(fail.length?1:0);
