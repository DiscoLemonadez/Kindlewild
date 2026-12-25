// Pictures of the bag and character screen. node tools/shots-bag.mjs [width height]
import {page,done,start} from './ui.mjs';
const [W,H]=[+process.argv[2]||1280,+process.argv[3]||720],wait=n=>page.waitForTimeout(n),name=`bag${W}`,shot=n=>page.screenshot({path:`/tmp/${n}.png`,timeout:120000});
await page.addInitScript(()=>localStorage.setItem('boreal-prefs-v1',JSON.stringify({sound:0,quality:'high'})));
await page.setViewportSize({width:W,height:H});await start('7');
await page.evaluate(()=>{for(const [i,n] of [['bag',1],['tarp',1],['pot',1],['bottle',1],['bark',4],['twigs',2],['split',3],['cord',3],['pemmican',12],['berries',5],['stone',2],['sticks',2],['hare',1]])for(let k=0;k<n;k++)game.put(i,i==='sticks'?.5:.05);game.stack('bottle').water=.6;game.tidy();
 const p=game.p,pile=[['split',5],['boughs',3],['round',1],['stone',3],['roots',2],['fish',1]];for(const [i,n] of pile)game.drop(i,n,i==='boughs'?.5:.1,undefined,p.x+.6,p.z+.5);
 game.addThing({type:'wicker',x:p.x-1,z:p.z+.8,rot:0,q:.8,items:[{id:'berries',n:14,wet:0},{id:'cord',n:2,wet:0}]});const b=game.body;b.torn={jacket:.4,sweater:0,shirt:.1};b.worn.sweater=.12;b.feet=.5;(b.wear||={}).mitts={id:'mitts',wet:0}});
await page.keyboard.press('Tab');await wait(1500);await shot(name);
const at=await page.locator('[data-wear="jacket"]').boundingBox();await page.mouse.move(at.x+20,at.y+20);await wait(300);await shot(name+'-tip');
const hare=await page.evaluate(()=>{const s=game.goods().find(s=>s.id==='hare');return `${s.in}-${s.x}-${s.y}`});const h=await page.locator(`[data-key="${hare}"]`).boundingBox();await page.mouse.move(h.x+20,h.y+20);await wait(300);await shot(name+'-item');
await done();
