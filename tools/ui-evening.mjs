// Long evenings in the real page, with the real mouse: the crafting screen, a basket, a carving from log to animal, and the guitar by the fire.
import {page,done,snap,start,act,line} from './ui.mjs';
let bad=0;const ok=(c,t)=>{if(!c)bad++;console.log(c?'ok  ':'FAILED',t)},run=(f,a)=>page.evaluate(f,a);
await page.setViewportSize({width:1280,height:720});await start('7');
const give=o=>run(o=>{for(const k in o)for(let i=0;i<o[k];i++)game.put(k,.1);game.emit('pack')},o),craft=async n=>{if(await page.locator('#panel').getAttribute('data-shows').catch(()=>'')!=='craft'||await page.locator('#panel').isHidden()){await page.keyboard.press('c');await page.waitForTimeout(250)}await page.click(`.cards button:has-text("${n}")`);await page.waitForTimeout(120)};
await run(()=>{game.gain('carving',4);game.body.wake=100;const p=game.p;window.home=[p.x,p.z]});
await give({withes:9,roots:3,split:3,round:1});
await run(()=>game.pack.filter(s=>s.id==='withes').forEach(s=>{s.wet=.9;s.soaked=game.t}));
await craft('Willow basket');await snap('ev-craft');console.log('    ',(await page.locator('#panel').innerText()).replace(/\n+/g,' | ').slice(-600));
// The basket, one press after another until it is done.
for(let i=0;i<6&&!await run(()=>game.has('basket'));i++){const b=page.locator('.act.main');if(await b.isDisabled()){console.log('     stopped:',await page.locator('#panel').innerText().then(t=>t.slice(-250).replace(/\n+/g,' | ')));break}await b.click();if(i===1){await page.keyboard.press('c');await run(async()=>{for(let k=0;k<25;k++){game.update(.1)}await frames(30)});await snap('ev-weaving');}await run(()=>idle());await craft('Willow basket');if(i===0)await snap('ev-next')}
ok(await run(()=>game.has('basket')&&!game.has('weave')),'one basket from the crafting screen, finished before a second is begun');
await page.keyboard.press('c');
// The carving.
const spot=await run(async()=>{game.seen??={};const {menuFor}=await import('./src/actions.js');for(let r=1.6;r<14;r+=.7)for(let a=0;a<6.3;a+=.4){const p={x:game.p.x+Math.sin(a)*r,z:game.p.z+Math.cos(a)*r},e=menuFor(game,p,[],[]).at(-1).entries.find(e=>e.key==='pit');if(e&&!e.why&&![...game.world.near(p.x,p.z,2.2)].some(o=>!o.gone))return [p.x,p.z]}});
await run(async()=>{view.zoom=view.zoomTo=11;await frames(4)});
ok(await act(spot,'Stand a log up to carve'),'stood a log up');const it=()=>run(()=>{const t=game.things.find(t=>t.type==='carving');return t&&{subj:t.subj,work:t.work,x:t.x,z:t.z}});console.log('    ',JSON.stringify(await it()));
await run(async()=>{const m=await import('./src/evening.js');window.ev=m;(game.met??=new Set())});
let t=await it();if(t){const s=await run(async([x,z])=>{view.focus.set(game.p.x,game.world.height(game.p.x,game.p.z)+.6,game.p.z);view.lastFill=null;await frames(4);return view.toScreen(x,game.world.height(x,z)+.5,z)},[t.x,t.z]);await page.mouse.move(s.x,s.y);await page.mouse.click(s.x,s.y,{button:'right'});await page.waitForTimeout(250);await snap('ev-carvemenu');console.log('    ',(await page.locator('#ctx').innerText()).replace(/\n/g,' / ').slice(0,700));await page.keyboard.press('Escape')}
// The guitar, from the pack.
await run(()=>{const s=game.put('guitar',.1);const g=game.stack('guitar');g.q=.7;g.tune=1;g.was=.1;const t=game.addThing({type:'fire',x:game.p.x+1.5,z:game.p.z+.6,fire:{pieces:[{cls:'split',wet:.1,left:.8,lit:true,warm:0},{cls:'split',wet:.1,left:.8,lit:true,warm:0}],coals:3,heat:9,smoke:.6,wind:0,ring:1,banked:false,stones:0,stoneHeat:0,everLit:true}},true);game.emit('pack')});
await page.keyboard.press('Tab');await page.waitForTimeout(300);if(await page.locator('#panel').getAttribute('data-shows')!=='pack')await page.click('.screens button:has-text("Pack")');await snap('ev-pack');
await page.keyboard.press('Tab');
const play=await run(async()=>{const {itemMenu}=await import('./src/actions.js');const m=itemMenu(game,game.stack('guitar'));const e=m.entries||m;const p=e.find(e=>/^Play/.test(e.label));if(!p||p.why)return p&&p.why||e.map(e=>e.label).join();game.queueUp?game.queueUp(p):game.order(p);return ''}).catch(e=>String(e).slice(0,300));ok(!play,'plays by the fire '+play);
await run(async()=>{for(let k=0;k<12;k++){game.update(.1);await frames(3)}});await snap('ev-play');console.log('    ',await run(()=>said()));
console.log(bad?bad+' FAILED':'all good');await done();
