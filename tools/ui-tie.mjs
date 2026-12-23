// Ties a tarp between two real trees with the mouse, walks under it, and turns the view.
import {page,done,snap,start} from './ui.mjs';
const fail=[],check=(name,ok,more='')=>{console.log(ok?'PASS':'FAIL',name,more);if(!ok)fail.push(name)};
await start('7');
// stand between two trees that will take a tarp
const pair=await page.evaluate(async()=>{const S=await import('./src/shelter.js');let best;const all=S.anchorsNear(game,game.p.x,game.p.z,40);
  for(const a of all)for(const b of all)if(a.id<b.id&&!S.whyNot(game,'tarp',a,b)){const d=Math.hypot(a.x-b.x,a.z-b.z),r=Math.hypot((a.x+b.x)/2-game.p.x,(a.z+b.z)/2-game.p.z);if(d>3&&(!best||r<best.r))best={r,a,b}}
  const {a,b}=best,n=Math.hypot(b.x-a.x,b.z-a.z);game.p.x=(a.x+b.x)/2+(b.z-a.z)/n*2.4;game.p.z=(a.z+b.z)/2-(b.x-a.x)/n*2.4;game._cover=null;game.updateEnv(0);
  view.zoom=view.zoomTo=15;view.focus.set(game.p.x,game.world.height(game.p.x,game.p.z)+.6,game.p.z);view.lastFill=null;await frames(6);return best});
const on=(o,up=.4)=>page.evaluate(([o,up])=>view.toScreen(o.x,game.world.height(o.x,o.z)+up,o.z),[o,up]);
const line=()=>page.evaluate(()=>document.getElementById('tie').hidden?null:document.getElementById('tie').innerText.replace(/\n/g,' | '));
const begin=async()=>{const s=await on(pair.a);await page.mouse.move(s.x,s.y);await page.mouse.click(s.x,s.y,{button:'right'});await page.locator('#ctx button',{hasText:'Tie one end of the tarp here'}).first().click();await page.waitForTimeout(300)};
await begin();check('picking starts',!!await line(),await line());
await page.keyboard.press('Escape');check('Esc cancels',!await line()&&await page.evaluate(()=>document.getElementById('front').hidden));
await begin();
const b=await on(pair.b);await page.mouse.move((b.x+(await on(pair.a)).x)/2,b.y+40);await page.waitForTimeout(700);await snap('ut1');
await page.mouse.move(b.x,b.y,{steps:4});await page.waitForTimeout(900);check('second end offered',/tie the tarp here/.test(await line()||''),await line());await snap('ut2');
await page.mouse.click(b.x,b.y);await page.evaluate(()=>idle());
const t=await page.evaluate(()=>{const t=game.things.find(t=>t.type==='tarp');return t&&{x:t.x,z:t.z,a:t.a.id,b:t.b.id}});
check('tarp hangs between the two chosen',t&&t.a===pair.a.id&&t.b===pair.b.id);
await page.evaluate(async t=>{game.order({label:'Walking',time:0,at:t,reach:.2,done(){}});idle();game.updateEnv(0);await frames(20)},t);await page.waitForTimeout(900);
const feel=await page.evaluate(()=>document.querySelector('#feel li').textContent);check('Sheltered comes first',/^Sheltered/.test(feel),feel);await snap('ut3');
// turning
const head=()=>page.evaluate(()=>Math.atan2(view.back.x,view.back.z));const h0=await head();
await page.keyboard.press('e');await page.waitForTimeout(2500);const h1=await head();check('E turns 45 degrees',Math.abs(Math.abs(Math.atan2(Math.sin(h1-h0),Math.cos(h1-h0)))-Math.PI/4)<.02,(h1-h0).toFixed(2));await snap('ut4');
for(const [k,dx,dy] of [['w',0,-1],['d',1,0]]){
  const r=await page.evaluate(async k=>{const p={x:game.p.x,z:game.p.z};game.obstacles=()=>[];dispatchEvent(new KeyboardEvent('keydown',{key:k}));await frames(8);dispatchEvent(new KeyboardEvent('keyup',{key:k}));const y=game.world.height(p.x,p.z),a=view.toScreen(p.x,y,p.z),b=view.toScreen(game.p.x,y,game.p.z);return [b.x-a.x,b.y-a.y]},k);
  const l=Math.hypot(...r);check(`${k} goes the right way after turning`,l>1&&(r[0]*dx+r[1]*dy)/l>.98,r.map(v=>v.toFixed(0))+'');
}
await page.keyboard.press('q');await page.waitForTimeout(2500);check('Q turns back',Math.abs(await head()-h0)<.02);
console.log(fail.length?'FAILED: '+fail.join(', '):'all good');await done();process.exit(fail.length?1:0);
