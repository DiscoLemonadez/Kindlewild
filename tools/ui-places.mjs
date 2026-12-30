// The right-click menu at each of the places, with the real mouse on the real page. Pictures: /tmp/pl-*.jpg
import {page,done,snap,start,more} from './ui.mjs';
let bad=0;const ok=(c,t)=>{if(!c)bad++;console.log(c?'ok  ':'FAILED',t)},run=(f,a)=>page.evaluate(f,a);
await page.setViewportSize({width:1280,height:720});await start('7');
for(const [place,kind,want] of [['ruin','cabin','Pry up a dry board'],['ruin','shelf','Go through what fell off the shelf'],['pond','lodge','Listen at the lodge'],['pond','dam','Pull sticks out of the dam'],['bog','cranberry','Pick cranberries'],['burn','char','Knock off some charcoal'],['cliff','seam','Break out tool stone'],['cliff','overhang','Gather dry litter from the back']]){
  const at=await run(async([place,kind])=>{const w=game.world,p=w.places.around(game.p.x,game.p.z,3000).filter(p=>p.kind===place).sort((a,b)=>a.x-b.x)[0],o=[...w.near(p.x,p.z,p.r)].find(o=>o.kind===kind&&(kind!=='cranberry'||(await0(game,o))));function await0(){return true}
    const s=Math.sin(o.rot),c=Math.cos(o.rot);game.p.x=o.x+(kind==='overhang'?s*3:kind==='cabin'?-s*3.4:1.4);game.p.z=o.z+(kind==='overhang'?c*3:kind==='cabin'?-c*3.4:1.4);game.stop(true);game._cover=null;game.updateEnv(0);view.zoom=view.zoomTo=18;view.focus.set(game.p.x,w.height(game.p.x,game.p.z)+.6,game.p.z);view.lastFill=null;await frames(6);const q=view.toScreen(o.x,w.height(o.x,o.z)+(kind==='char'?1:.15),o.z);return [q.x,q.y]},[place,kind]);
  await page.mouse.click(at[0],at[1],{button:'right'});await page.waitForTimeout(250);await more();const text=await page.locator('#ctx').innerText().catch(()=>'');await snap('pl-'+kind);
  const names=await page.locator('#ctx .col').nth(0).locator('button').allInnerTexts();ok(text.includes(want),`${kind}: ${names.join(' | ').replace(/\n/g,' ')}`);await page.keyboard.press('Escape');
}
await done();process.exit(bad?1:0);
