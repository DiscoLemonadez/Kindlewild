// The pack and body screens, with the real mouse: drag, turn, tabs, setting the pack down and walking off.
import {page,done,snap,start} from './ui.mjs';
const ok=(c,t)=>console.log(c?'ok  ':'FAILED',t);
await page.setViewportSize({width:1280,height:720});await start('7');
const run=f=>page.evaluate(f), inn=id=>page.evaluate(id=>{const s=game.goods().find(s=>s.id===id);return s?`${s.in} ${s.x} ${s.y} ${s.turn?1:0}`:'none'},id);
await run(()=>{for(const [i,n] of [['bag',1],['bottle',1],['bark',4],['twigs',3],['split',5],['cord',2],['pemmican',12],['berries',2]])for(let k=0;k<n;k++)game.put(i,.05);game.tidy()});
await page.keyboard.press('i');await page.waitForTimeout(300);await snap('pk1');
const rect=q=>page.evaluate(q=>{const r=document.querySelector(q).getBoundingClientRect();return{x:r.x,y:r.y}},q),tile=k=>rect(`[data-key="${k}"]`),key=async id=>{const [a,x,y]=(await inn(id)).split(' ');return `${a}-${x}-${y}`};
const drag=async(id,to,turn)=>{const b=await tile(await key(id));await page.mouse.move(b.x+10,b.y+10);await page.mouse.down();await page.mouse.move(b.x+30,b.y+22,{steps:3});if(turn)await page.keyboard.press('r');await page.mouse.move(to[0],to[1],{steps:5});return()=>page.mouse.up()};
const grid=k=>rect(`[data-grid="${k}"]`),tab=async k=>{const b=await rect(`.tabs [data-pocket="${k}"]`);return[b.x+12,b.y+10]};
const half=process.argv[2];let up;
{const at=await run(()=>{const r=[];for(const b of [...document.querySelectorAll('.tabs button')].map(b=>b.dataset.pocket)){document.querySelector(`.tabs [data-pocket="${b}"]`).click();r.push(Math.round(document.querySelector('.tabs').getBoundingClientRect().y))}document.querySelector('.tabs [data-pocket="main"]').click();return r});ok(new Set(at).size===1,'the tabs stay put whichever pocket is open: '+at)}
if(!half||half==='1'){
let m=await grid('main');up=await drag('axe',[m.x+3*36+10,m.y+3*36+10]);await snap('pk2');await up();ok((await inn('axe')).startsWith('main'),'axe dragged into the main compartment: '+await inn('axe'));
up=await drag('axe',[m.x+2*36+10,m.y+5*36+14],true);await up();ok((await inn('axe')).endsWith(' 1'),'turned with R: '+await inn('axe'));
up=await drag('ferro',await tab('hip'));await up();ok((await inn('ferro')).startsWith('hip'),'ferro dropped on the hip belt tab: '+await inn('ferro'));
}
if(!half||half==='3'){
await page.click('.tabs [data-pocket="main"]');up=await drag('twigs',await tab('front'));await page.waitForTimeout(600);ok(await page.locator('[data-grid="front"]').count()===1,'resting on a tab opens it');await up();ok((await inn('twigs')).startsWith('front'),'and it can be dropped there: '+await inn('twigs'));
}
if(!half||half==='2'){
await page.click('.tabs [data-pocket="straps"]');await snap('pk3');ok(await page.locator('[data-grid="straps"] .tile').count()===1,'bedroll on the straps');
await page.click('[data-grid="straps"] .tile');await page.click('#ctx button:has-text("Move it to")');console.log('     menu:',(await page.locator('#ctx').innerText()).replace(/\n+/g,', '));ok(await page.locator('#ctx button:has-text("Lid")').count()===0&&await page.locator('#ctx button:has-text("arms")').count()===0,'the menu offers only pockets it fits, and never my arms');await page.keyboard.press('Escape');
await run(()=>game.move(game.stack('ferro'),'pockets'));const lb=await run(()=>game.load());await page.click('.act:has-text("Set it down")');await run(()=>idle());ok(await run(()=>!!game.bag),'pack set down');ok(await run(()=>game.load())<lb-8,'lighter without it');
await page.waitForTimeout(300);await snap('pk4');ok(await page.locator('text=set down beside me').count()===1,'still open to me beside it');
await page.click('.x');await run(async()=>{view.zoomTo=view.zoom=15;await frames(4)});await snap('pk5');
await run(()=>{game.p.x+=30;game.updateEnv(0)});await page.keyboard.press('i');await page.waitForTimeout(300);ok(await page.locator('text=not here').count()===1,'out of reach from 30 m');ok(await run(()=>!game.has('bark')&&game.has('ferro')),'only what is on me is usable');
await run(()=>{const s=game.serialize();window.saved=s});await run(()=>{game.order({label:'x',time:0,at:{x:game.bag.x,z:game.bag.z},reach:1,done(){game.wearPack()}});idle()});ok(await run(()=>!game.bag&&game.has('bark')),'picked up again with everything in it');
}
if(!half||half==='4'){
if(half)await page.keyboard.press('i');await page.keyboard.press('i');await run(()=>{const b=game.body;b.hand=.6;b.feet=.6;b.worn.jacket=.3;b.thirst=4.8;b.quick=400});await page.keyboard.press('b');await page.waitForTimeout(300);await snap('pk6');
await page.click('.figure [data-part="legL"]');ok((await page.innerText('.spot')).includes('Left leg'),'clicking a leg shows it');await page.click('.wear .act >> nth=0');await run(()=>idle());await page.waitForTimeout(900);await snap('pk7');ok(await run(()=>game.body.off.jacket),'jacket off from the screen');
await page.keyboard.press('b');await run(async()=>{view.zoomTo=view.zoom=15;await frames(4)});await snap('pk8');
}
await done();
