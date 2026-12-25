// The bag with the character beside it, with the real mouse: drag, turn, belt, words only, setting the bag down and walking off.
import {page,done,snap,start} from './ui.mjs';
const ok=(c,t)=>console.log(c?'ok  ':'FAILED',t);
await page.setViewportSize({width:1280,height:720});await start('7');
const run=f=>page.evaluate(f),wait=n=>page.waitForTimeout(n),inn=id=>page.evaluate(id=>{const s=game.goods().find(s=>s.id===id);return s?`${s.in} ${s.x} ${s.y} ${s.turn?1:0}`:'none'},id);
await run(()=>{for(const [i,n] of [['knife',1],['bag',1],['bottle',1],['bark',4],['twigs',3],['split',5],['cord',2],['pemmican',12],['berries',2]])for(let k=0;k<n;k++)game.put(i,.05);game.stack('bottle').water=.5;game.tidy()});
await page.keyboard.press('Tab');await wait(300);await snap('pk1');
const rect=q=>page.evaluate(q=>{const r=document.querySelector(q).getBoundingClientRect();return{x:r.x,y:r.y,w:r.width,h:r.height}},q),key=async id=>{const [a,x,y]=(await inn(id)).split(' ');return `${a}-${x}-${y}`};
const drag=async(id,to,turn)=>{const b=await rect(`[data-key="${await key(id)}"]`);await page.mouse.move(b.x+10,b.y+10);await page.mouse.down();await page.mouse.move(b.x+30,b.y+22,{steps:3});if(turn)await page.keyboard.press('r');await page.mouse.move(to[0],to[1],{steps:5});return()=>page.mouse.up()};
const half=process.argv[2];let up;
if(!half||half==='1'){
ok(await page.locator('.tabs, .packmap').count()===0&&await page.locator('[data-grid]').count()===1,'one bag, no pockets');
const text=await page.locator('#panel').innerText();ok(!/\d\s*(lb|L|kcal|%|°)|\d\.\d|out of 10/i.test(text),'no weights, measures or scores on the screen');ok(!/\d/.test(await page.locator('.me .glance').innerText()),'no numbers about the body');ok(await page.locator('.state').count()>=6,'how he is, in words');
const p=await rect('#panel');ok(p.y>=0&&p.y+p.h<=720&&p.x>=0,'the screen fits 1280 by 720: '+JSON.stringify(p));ok(await run(()=>{const e=document.getElementById('panel');return e.scrollHeight<=e.clientHeight+1}),'and the bag needs no scrolling');
const g=await rect('[data-grid]'),c=g.w/10;up=await drag('axe',[g.x+7*c+10,g.y+7*c+10]);await snap('pk2');await up();ok((await inn('axe')).startsWith('bag'),'axe dragged from the belt into the bag: '+await inn('axe'));
up=await drag('axe',[g.x+6*c+10,g.y+7*c+14],true);await up();ok((await inn('axe')).endsWith(' 1'),'turned with R: '+await inn('axe'));
const m=await rect('.me');up=await drag('axe',[m.x+150,m.y+150]);ok(await page.locator('.chips.taking').count()===1,'the belt lights up for it');await up();ok((await inn('axe')).startsWith('belt'),'and it goes back on the belt by dropping it on him: '+await inn('axe'));
up=await drag('pemmican',[m.x+150,m.y+150]);await up();ok((await inn('pemmican')).startsWith('bag'),'food stays in the bag');
}
if(!half||half==='4'){
const f=await rect('[data-ground]');up=await drag('split',[f.x+300,f.y+f.h/2]);await up();await wait(300);ok(await run(()=>game.things.some(t=>t.type==='pile')),'dropped on the ground row, it is put down');await snap('pk3');
}
if(!half||half==='2'){
await page.click(`[data-key="${await key('bottle')}"]`);const menu=(await page.locator('#ctx').innerText()).replace(/\n+/g,', ');console.log('     menu:',menu);ok(!/Move it to|Lid|Front|Straps/.test(menu)&&/on my belt/.test(menu),'the menu names no pockets, and offers the belt');await page.locator('#ctx button',{hasText:'Hang it on my belt'}).click();await wait(200);ok((await inn('bottle')).startsWith('belt'),'and hangs it there');
const lb=await run(()=>game.load());await page.click('.act:has-text("Set it down")');await run(()=>idle());ok(await run(()=>!!game.bag),'bag set down');ok(await run(()=>game.load())<lb-8,'lighter without it');
await wait(300);await snap('pk4');ok(await page.locator('text=My bag, beside me').count()===1,'still open to me beside it');
await page.click('.x');await run(()=>{game.p.x+=30;game.updateEnv(0)});await page.keyboard.press('i');await wait(300);ok(await page.locator('text=My bag is not here').count()===1,'out of reach from 30 m');await snap('pk5');ok(await run(()=>!game.has('bark')&&game.has('ferro')),'only what is on me is usable');
await run(()=>{game.order({label:'x',time:0,at:{x:game.bag.x,z:game.bag.z},reach:1,done(){game.wearPack()}});idle()});ok(await run(()=>!game.bag&&game.has('bark')),'picked up again with everything in it');
}
if(!half||half==='3'){
await run(()=>{const b=game.body;b.feet=.6;b.worn.jacket=.3;b.thirst=4.8;b.quick=400});await wait(1000);await snap('pk6');ok(/thirsty/i.test(await page.innerText('.spot')+await page.innerText('.states')),'it changes while open');
await page.click('.figure [data-part="legL"]');ok((await page.innerText('.spot')).includes('Left leg'),'clicking a leg shows it');await page.click('.state:has-text("Warmth")');ok(await page.locator('.spot .tags span').count()>0,'warmth says what warms and cools');
await page.click('.wear .act >> nth=0');await run(()=>idle());await wait(900);ok(await run(()=>game.body.off.jacket),'jacket off from the screen');await page.locator('.wear',{hasText:'Boots'}).locator('.act').click();await run(()=>idle());await wait(900);ok(await run(()=>game.body.off.boots),'boots off too');await snap('pk7');
await page.setViewportSize({width:1920,height:1080});await wait(900);await snap('pk8');await run(()=>{document.querySelector('.me').scrollTop=9999});await snap('pk9');
}
if(!half||half==='5'){
// Body heat in colour, and the clothes under the pointer.
const tint=()=>page.locator('.figure [data-part="chest"] .heat').getAttribute('fill'),over=async k=>{const r=await rect(`.figure [data-part="${k}"]`);await page.mouse.move(r.x+r.w/2,r.y+r.h*.3);await wait(150);return (await page.locator('#worn').innerText()).replace(/\n+/g,', ')};
const fine=await tint();ok(/Canvas jacket, fine condition, dry/.test(await over('chest')),'over his chest: '+await over('chest'));await snap('pk10');
await run(()=>{const b=game.body;b.torn={jacket:.8,sweater:.1,shirt:.4};b.worn.jacket=.3;b.worn.shirt=.2;b.feet=.8;b.core=34.6;b.numb=.6;b.spare=-80;game.weather.at=()=>({rain:0,wind:9,temp:20,cloud:1,from:0,coming:0});game.updateEnv(0);game.simulate(.2,1.2)});await wait(1200);
const cold=await over('chest');ok(/Canvas jacket, tattered, wet/.test(cold)&&/Wool sweater, a little worn, dry/.test(cold),'torn and wet: '+cold);ok(!/\d/.test(cold),'still no numbers');ok(await tint()!==fine,`the colour follows his warmth: ${fine} to ${await tint()}`);await snap('pk11');console.log('     feet:',await over('footL'));console.log('     hand:',await over('handR'));
await run(()=>{const b=game.body;b.off.jacket=true;b.worn.shirt=b.feet=b.numb=0;b.spare=260;game.weather.at=()=>({rain:0,wind:0,temp:88,cloud:0,from:0,coming:0});game.updateEnv(0);b.core=39.4});await wait(900);const hot=await tint();ok(/e2402b|ec8a3a/.test(hot),'and hot is another: '+hot);await snap('pk12');
await page.keyboard.press('Tab');await wait(200);ok(await page.locator('#worn').isHidden(),'it goes away with the screen');
}
await done();
