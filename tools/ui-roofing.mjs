// Puts a roof on with the mouse in the real page: pick it from the menu, mark four squares over a small room, take one back, Esc, and he builds them.
import {page,done,snap,start,line as pick,more} from './ui.mjs';
const fail=[],check=(name,ok,more='')=>{console.log(ok?'PASS':'FAIL',name,more);if(!ok)fail.push(name)};
await start('3');
const at=await page.evaluate(async()=>{window.R=await import('./src/rooms.js');window.F=await import('./src/roofing.js');const W=await import('./src/walling.js'),w=game.world,p=game.p;let x=Math.round(p.x),z=Math.round(p.z);
  for(const o of [...w.near(x,z,8)])w.change(o,{gone:true});for(const d of [0,1,2])game.weather.day(d).spells=[];
  const wall=(a,b,rot,door)=>{const t=W.setPiece(game,W.fitPiece(game,W.pieceAt(game,a,b,rot),'pole',door));t.done=R.stepsOf(t).length;game.touch(t)},T=Math.PI/2;for(const i of [0,1]){wall(x+i+.5,z,0);wall(x+i+.5,z+2,0,i===1);wall(x,z+i+.5,T);wall(x+2,z+i+.5,T)}
  for(const [id,n] of [['pole',8],['boughs',4],['debris',4]])game.addThing({type:'pile',x:x+4,z:z+3,items:[{id,n,wet:.1}]});
  p.x=x+3;p.z=z+3.4;game._cover=null;game.updateEnv(0);view.zoom=view.zoomTo=15;view.focus.set(p.x,w.height(p.x,p.z)+.6,p.z);view.lastFill=null;await frames(6);return {ground:[x+3.6,z+4.2],sq:[[0,0],[1,0],[0,1],[1,1]].map(([i,k])=>[x+i+.5,z+k+.5])}});
const on=(q,up=0)=>page.evaluate(([x,z,up])=>view.toScreen(x,game.world.height(x,z)+up,z),[...q,up]),line=()=>page.evaluate(()=>document.getElementById('tie').hidden?'':document.getElementById('tie').innerText.replace(/\n/g,' | '));
{const s=await on(at.ground);await page.mouse.move(s.x,s.y);await page.mouse.click(s.x,s.y,{button:'right'});const b=await pick('Bough roof');if(!b){console.log('NO LINE',await page.locator('#ctx').innerText());process.exit(1)}await snap('rf0');await b.click();}await page.waitForTimeout(300);
let s=await on(at.ground);await page.mouse.move(s.x,s.y);await page.waitForTimeout(250);check('it says why it cannot hang in the air',/rest it on|one side/.test(await line()),await line());
for(const q of at.sq){s=await on(q,1.75);await page.mouse.move(s.x,s.y);await page.waitForTimeout(200);if(q===at.sq[1])await snap('rf1');await page.mouse.click(s.x,s.y);await page.waitForTimeout(150)}
check('four are marked where he points',await page.evaluate(sq=>sq.every(([x,z])=>tyingNow().placed.some(t=>Math.hypot(t.x-x,t.z-z)<.05)),at.sq),await line());
await page.mouse.click(s.x,s.y);await page.waitForTimeout(150);check('a second click takes one back',await page.evaluate(()=>tyingNow().placed.length)===3);await page.mouse.click(s.x,s.y);await page.waitForTimeout(150);
const way=()=>page.evaluate(()=>tyingNow().piece.way),w0=await way();await page.keyboard.press('r');await page.waitForTimeout(150);check('R turns the poles',await way()!==w0);await page.keyboard.down('Alt');await page.waitForTimeout(150);check('Alt lets go of everything',await page.evaluate(()=>tyingNow()?.free===true));await page.keyboard.up('Alt');
await page.keyboard.press('Escape');await page.waitForTimeout(200);check('Esc puts the tool away',!(await line()));check('he has work waiting',await page.evaluate(()=>game.queue.length+(game.current?1:0))>0);
await page.evaluate(()=>{for(let i=0;i<5000&&(game.current||game.queue.length);i++){game.body.breath=100;game.body.thirst=0;ff(.25)}});await page.evaluate(()=>frames(8));
check('the room is roofed',await page.evaluate(()=>F.slabs(game).length===4&&F.slabs(game).every(F.isLaid)&&R.roofShare(R.rooms(game)[0].roof)===1),await page.evaluate(()=>said()));await snap('rf2');
s=await on(at.sq[1],1.75);await page.mouse.move(s.x,s.y);await page.mouse.click(s.x,s.y,{button:'right'});await page.waitForTimeout(300);await more();check('pointing at the roof offers its own lines',/smoke hole/i.test(await page.locator('#ctx').innerText()),(await page.locator('#ctx').innerText()).replace(/\n/g,' | ').slice(0,300));
console.log(fail.length?'FAILED: '+fail.join(', '):'all good');await done();process.exit(fail.length?1:0);
