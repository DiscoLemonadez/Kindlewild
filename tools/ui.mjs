import {page,base,done,snap} from './shot.mjs';
export {page,done,snap};
const who=process.env.WHO||'builder';          // which of the five walks in: WHO=forager node tools/check-moves.mjs
await page.addInitScript(who=>{window.__test=1;localStorage.setItem('boreal-who',JSON.stringify(who));localStorage.setItem('boreal-prefs-v1','{"sound":0,"quality":"low"}')},who);await page.setViewportSize({width:800,height:450});
export const start=async(seed='7')=>{await page.goto(base+'/index.html');await page.waitForSelector('.menu .item',{timeout:50000});await page.click('text=Start Game');await page.click('text=Next');await page.fill('#seed',seed);await page.click('button:has-text("Walk in")');await page.waitForFunction('window.game&&view.g===game');await page.waitForTimeout(600);
 await page.evaluate(()=>{window.ff=(m)=>{const e=game.t+m;while(game.t<e&&!game.over)game.update(.1)};window.idle=()=>{let i=0;while((game.current||game.queue.length)&&i++<30000&&!game.over)game.update(.1);return i};
  window.near=(k,ok=()=>true)=>[...game.world.near(game.p.x,game.p.z,40)].filter(o=>o.kind===k&&ok(o)).sort((a,b)=>Math.hypot(a.x-game.p.x,a.z-game.p.z)-Math.hypot(b.x-game.p.x,b.z-game.p.z));
  window.frames=async n=>{for(let i=0;i<n;i++)await new Promise(r=>requestAnimationFrame(r))};window.said=()=>[...document.querySelectorAll('#says p')].map(p=>p.textContent).slice(-2).join(' / ')}); };
// Find a line anywhere in the open menu, opening its columns the way a pointer would.
// Opens the short menu out to everything there is.
export const more=async()=>{const m=page.locator('#ctx .more');if(await m.count()){await m.click();await page.waitForTimeout(120)}};
// target: only under the thing of this name. The menu opens short, so everything behind "More" is opened first.
export const line=async(label,target)=>{
  const col=n=>page.locator('#ctx .col').nth(n),subs=n=>col(n).locator('button.sub'),want=n=>(n===undefined?page.locator('#ctx'):col(n)).locator('.rows button:not(.sub):not(.more)',{hasText:label}).first();
  if(!await page.locator('#ctx .col').count())return null;
  const lead=await col(0).locator('h3').innerText().catch(()=>''),here=!target||target.test(lead);
  if(here&&await want().count())return want();
  if(await col(0).locator('.more').count())await col(0).locator('.more').click(); if(here&&await want(0).count())return want(0);
  const dig=async n=>{const k=await subs(n).count();for(let i=0;i<k;i++){if(n===0&&!here&&!target.test(await subs(0).nth(i).innerText()))continue;await subs(n).nth(i).click();if(await want(n+1).count())return want(n+1);const q=n<2&&await dig(n+1);if(q)return q}return null};
  return await dig(0)||null};
// Right-click a world point with the real mouse, then click a menu line.
export const act=async(at,label)=>{
  // the view eases after the player; bring it to rest first
  await page.evaluate(async()=>{await frames(3);view.focus.set(game.p.x,view.g.world.height(game.p.x,game.p.z)+.6,game.p.z);view.lastFill=null;await frames(3)});
  const s=await page.evaluate(([x,z])=>view.toScreen(x,game.world.height(x,z),z),at);
  await page.mouse.move(s.x,s.y);await page.mouse.click(s.x,s.y,{button:'right'});
  const b=await line(label);
  if(!b){console.log('NO MENU LINE',label,'|',(await page.locator('#ctx').innerText()).replace(/\n/g,' / ').slice(0,400));return false}
  if(await b.getAttribute('aria-disabled')){console.log('BLOCKED',label,(await b.innerText()).replace(/\n/g,' '));await page.keyboard.press('Escape');return false}
  await b.click();
  // What goes on the building grid is pointed out next.
  if(await page.locator('#tie').isVisible()){await page.mouse.move(s.x,s.y);await page.waitForTimeout(150);if(await page.locator('#tie.bad').count())console.log('NO ROOM',label,await page.locator('#tie').innerText());await page.mouse.click(s.x,s.y);if(await page.locator('#tie').isVisible())await page.keyboard.press('Escape');}
  const n=await page.evaluate(()=>idle());console.log('ok',label,'steps',n,'|',await page.evaluate(()=>said()));return true};
