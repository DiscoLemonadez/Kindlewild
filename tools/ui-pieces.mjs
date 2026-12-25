// Puts up walls round a tarp with the mouse in the real page: pick the wall from the menu, turn it, click three pieces, Esc, and he builds them.
import {page,done,snap,start,line as pick} from './ui.mjs';
const fail=[],check=(name,ok,more='')=>{console.log(ok?'PASS':'FAIL',name,more);if(!ok)fail.push(name)};
await start('3');
const at=await page.evaluate(async()=>{const S=await import('./src/shelter.js');window.R=await import('./src/rooms.js');window.S=S;const w=game.world,p=game.p;let x=Math.round(p.x),z=Math.round(p.z);
  for(const o of [...w.near(x,z,8)])w.change(o,{gone:true});for(const d of [0,1,2])game.weather.day(d).spells=[];
  const c=Math.cos(.4),s=Math.sin(.4),e=[-1.7,1.7].map(k=>S.anchorOf(game.addThing({type:'post',x:x+s*k,z:z+c*k,firm:true})));const t=game.addThing({...S.between('tarp',...e),side:0,bed:0});
  for(const [id,n] of [['pole',8],['round',14],['sticks',6]])game.addThing({type:'pile',x:x+3,z:z+3,items:[{id,n,wet:.1}]});
  p.x=x+2.6;p.z=z+1.5;game._cover=null;game.updateEnv(0);view.zoom=view.zoomTo=15;view.focus.set(p.x,w.height(p.x,p.z)+.6,p.z);view.lastFill=null;await frames(6);
  const u=[Math.sin(t.rot),Math.cos(t.rot)],v=S.across(t),near=[1,-1].map(k=>[t.x+v.x*k,t.z+v.z*k]).sort((a,b)=>Math.hypot(b[0]-p.x,b[1]-p.z)-Math.hypot(a[0]-p.x,a[1]-p.z))[0];
  return {rot:t.rot,ground:[x+3.4,z+.4],edge:[-1,0,1].map(k=>[near[0]+u[0]*k,near[1]+u[1]*k])}});
const on=(q)=>page.evaluate(([x,z])=>view.toScreen(x,game.world.height(x,z),z),q),line=()=>page.evaluate(()=>document.getElementById('tie').hidden?'':document.getElementById('tie').innerText.replace(/\n/g,' | '));
{const s=await on(at.ground);await page.mouse.move(s.x,s.y);await page.mouse.click(s.x,s.y,{button:'right'});const b=await pick('Stacked log wall');if(!b){console.log('NO LINE',await page.locator('#ctx').innerText());process.exit(1)}await snap('up0');await b.click();}await page.waitForTimeout(300);check('the tool is open',/log wall/i.test(await line()),await line());
let s=await on(at.edge[0]);await page.mouse.move(s.x,s.y);await page.waitForTimeout(300);const first=await page.evaluate(()=>({rot:tyingNow()?.piece?.rot}));
// turn it if it faces the wrong way
const lined=()=>page.evaluate(rot=>{const p=tyingNow().piece,d=((p.rot-(rot+Math.PI/2))%Math.PI+Math.PI)%Math.PI;return Math.min(d,Math.PI-d)<.05&&!!p.free},at.rot);
if(!await lined()){await page.keyboard.press('r');await page.waitForTimeout(200)}check('it lines up with the edge of the tarp',await lined(),await line());await snap('up1');
for(const q of at.edge){s=await on(q);await page.mouse.move(s.x,s.y);await page.waitForTimeout(150);await page.mouse.click(s.x,s.y);await page.waitForTimeout(150)}
check('three are marked',await page.evaluate(()=>tyingNow().placed.length)===3,await line());await page.mouse.click(s.x,s.y);await page.waitForTimeout(150);check('a second click takes one back',await page.evaluate(()=>tyingNow().placed.length)===2);await page.mouse.click(s.x,s.y);await page.waitForTimeout(150);
await page.keyboard.down('Alt');await page.waitForTimeout(150);check('Alt lets go of everything',await page.evaluate(()=>tyingNow()?.free===true));await page.keyboard.up('Alt');
await page.keyboard.press('Escape');await page.waitForTimeout(200);check('Esc puts the tool away',!(await line()));
const n0=await page.evaluate(()=>game.queue.length+(game.current?1:0));check('he has work waiting',n0>0,n0);
await page.evaluate(()=>{for(let i=0;i<4000&&(game.current||game.queue.length);i++){game.body.breath=100;game.body.thirst=0;ff(.25)}});await page.evaluate(()=>frames(8));
const w=await page.evaluate(()=>game.things.filter(t=>t.type==='wall').map(t=>({done:t.done,of:R.stepsOf(t).length,b:t.b,tall:t.tall,x:+t.x.toFixed(2),z:+t.z.toFixed(2)})));check('three walls stand',w.length===3&&w.every(t=>t.done===t.of),JSON.stringify(w)+' '+await page.evaluate(()=>said()));check('as one building',new Set(w.map(t=>t.b)).size===1);await snap('up2');
console.log(fail.length?'FAILED: '+fail.join(', '):'all good');await done();process.exit(fail.length?1:0);
