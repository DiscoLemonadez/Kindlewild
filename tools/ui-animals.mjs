// Right-clicking animals and tracks with the real mouse, and hunting with a real frame loop. node tools/ui-animals.mjs [near|hunt]
import {page,done,snap,start,line} from './ui.mjs';
let bad=0;const ok=(c,t)=>{if(!c)bad++;console.log(c?'ok  ':'FAILED',t)};
const part=process.argv[2]||'all';
await start('7');
await page.evaluate(async()=>{const at=game.weather.at.bind(game.weather);game.weather.at=t=>({...at(t),rain:0,wind:2,cloud:.2});game.t=14*60;for(const [i,n] of [['stone',3],['bow',1],['arrow',5],['slingshot',1],['pebble',6]])game.give(i,n,0);game.p.dir=.8;
 window.put=(kind,d,m={})=>{const p=game.p,x=p.x+Math.sin(.8)*d,z=p.z+Math.cos(.8)*d,a={id:game.beasts.next++,kind,x,z,dir:2.4,up:0,state:'still',speed:0,alarm:0.32,gone:0,wait:9e9,spotted:true,home:'x',home0:{x,z},...m};game.beasts.list=[a];window.a=a;game._wild&&(game._wild.scan=9e9);return a};
 window.calm=()=>{window.a.alarm=.32;window.a.state='still'};put('grouse',3.2);setInterval(()=>{if(window.hold){game.beasts.list.length||0;a.alarm=Math.min(a.alarm,.4)}},50);window.hold=true;view.zoom=view.zoomTo=15;await frames(30)});
const click=async(b)=>{const s=await page.evaluate(()=>{const o=view.beasts.shown.get(a.id);return{...view.toScreen(a.x,game.world.height(a.x,a.z)+.2,a.z),show:o&&o.show.value,seen:view.sight.seen(a.x,a.z)}});await page.mouse.move(s.x,s.y);await page.waitForTimeout(600);console.log('   tag:',await page.locator('#tag').innerText().catch(()=>''),'shown',s.show?.toFixed(2),'seen',s.seen.toFixed(2));await page.mouse.click(s.x,s.y,{button:b});return s};
if(part!=='hunt'){
await page.evaluate(()=>{a.held=1e9});await click('right');await (await line(/Shoot an arrow/)).hover();await page.waitForTimeout(80);const text=(await page.locator('#ctx').innerText()).replace(/\n/g,' / ');console.log('   ',text.slice(0,420));ok(/Throw a stone/.test(text)&&/arrow/.test(text)&&/slingshot/.test(text)&&/odds|long shot/i.test(text)&&!/%/.test(text),'the grouse has a menu, with odds in words');await snap('ui-animal-menu');
const b=await line('Shoot an arrow');await b.click();const shot=await page.evaluate(async()=>{let hit=0;game.on((t,d)=>{if(t==='shot')hit=d});for(let i=0;i<200&&!hit;i++)await frames(1);return{hit,arrows:game.count('arrow'),lost:(game.beasts.lost||[]).length,list:game.beasts.list.length,air:view.beasts.air.length}});ok(shot.hit,`an arrow flew: ${JSON.stringify(shot)}`);await snap('ui-animal-shot');

await page.evaluate(async()=>{const A=await import('/src/animals.js');game.beasts.list=[];const p=game.p;for(let i=0;i<6;i++)A.track(game,{kind:'moose',id:9999},0,game.t-90+i,p.x+Math.sin(.8)*(1.5+i*1.5),p.z+Math.cos(.8)*(1.5+i*1.5),.8);window.q=game.beasts.tracks.at(-5);view.beasts.wait=0;await frames(90)});
const s=await page.evaluate(()=>({...view.toScreen(q[1],game.world.height(q[1],q[2]),q[2]),a:view.beasts.alpha.get(q)}));await page.mouse.move(s.x,s.y);await page.waitForTimeout(500);await page.mouse.click(s.x,s.y,{button:'right'});const r=await line('Read them',/Tracks/);ok(r,`tracks can be clicked, drawn at ${s.a?.toFixed(2)}`);await snap('ui-tracks');if(r){await r.click();await page.evaluate(()=>idle());const w=await page.evaluate(()=>said());ok(/Moose/.test(w),w)}
}
const keep=async()=>{const b=page.locator('button:has-text("Keep going")');if(await b.count()&&await b.first().isVisible()){await b.first().click();await page.waitForTimeout(250)}};
if(part!=='near'){
// A whole hunt with the mouse: look for tracks, follow, get close, shoot.
await page.evaluate(async()=>{const A=await import('/src/animals.js');game.beasts.hunt=null;game.beasts.list=[];game.season.snow=.05;game.t=1440+8*60;game.body.skills.hunt=9;game.give('arrow',12);clearInterval(0);window.hold=false;window.rnd=Math.random;Math.random=()=>window.rnd()*.32;let best=null;for(let r=4;r<200&&!best;r+=4)for(let q=0;q<6.3;q+=.5){const x=game.p.x+Math.sin(q)*r,z=game.p.z+Math.cos(q)*r;for(const h of A.homes(game,x,z,34,'hare'))if(Math.hypot(h.x-x,h.z-z)>24&&game.world.bank(x,z)>3&&game.world.open(x,z)>.4)best=best||[x,z]}if(best){game.p.x=best[0];game.p.z=best[1];game._cover=null;view.focus.y=-99}await frames(60)});
await page.waitForTimeout(500);await keep();
const spot=async()=>{await keep();const s=await page.evaluate(()=>view.toScreen(game.p.x+1.2,game.world.height(game.p.x+1.2,game.p.z+1.2),game.p.z+1.2));await page.mouse.move(s.x,s.y);await page.mouse.click(s.x,s.y,{button:'right'});await page.waitForTimeout(150)};
let found=false;for(let i=0;i<6&&!found;i++){await spot();const t=await line('Look for tracks',/Hunt|Ground/);if(!t){console.log(await page.locator('#ctx').innerText());break}if(!i)await snap('ui-hunt-look');await t.click();await page.evaluate(()=>idle());found=await page.evaluate(()=>!!game.beasts.hunt)}
ok(found,'tracks found: '+await page.evaluate(()=>said()));let shotAt=false,steps=[];
for(let i=0;i<14&&found&&!shotAt;i++){await spot();const t=await line(/Shoot an arrow|Get closer, slowly|Follow the|Cast around/,/The hunt|hare|grouse|squirrel|moose/i);if(!t){console.log('no line:',(await page.locator('body').innerText()).replace(/\n/g,' / ').slice(0,500),await page.evaluate(()=>JSON.stringify([game.beasts.hunt,game.t/60,said()])));await snap('ui-hunt-none');break}const w=(await t.innerText()).replace(/\n/g,' / ');steps.push(w);if(i===0||/closer|arrow/.test(w))await snap('ui-hunt-'+i);shotAt=/arrow/.test(w);await t.click();await page.evaluate(()=>idle())}
console.log('   ',steps.join('\n    '));await keep();ok(shotAt,'followed, got close and shot, all by right-click');await snap('ui-hunt-end');await page.evaluate(()=>{Math.random=window.rnd});
}
if(part!=='hunt'){
ok(await page.evaluate(()=>{for(const id of ['pebble','spear','bow','arrow','slingshot','grouse','hide','scraped','leather','bone','sinew','guts','fat'])game.give(id,1,0);return true}),'items given');await page.keyboard.press('Tab');await page.waitForTimeout(500);await snap('ui-pack-hunt');await page.keyboard.press('Tab');await page.keyboard.press('c');await page.waitForTimeout(500);ok(/Wooden spear/.test(await page.locator('#panel').innerText()),'crafting lists the hunting things');
}
console.log(bad?`${bad} FAILED`:'all good');await done();process.exit(bad?1:0);
