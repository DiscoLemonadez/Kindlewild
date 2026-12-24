// The screens around the game: gear, help, crafting, journal, morning and death, and where he stands while a panel is open. Real mouse. Part 1, 2 or 3 on its own, or all.
import {page,done,snap,start} from './ui.mjs';
let bad=0;const ok=(c,t)=>{if(!c)bad++;console.log(c?'ok  ':'FAILED',t)},run=(f,a)=>page.evaluate(f,a),part=process.argv[2],wait=n=>page.waitForTimeout(n),text=q=>page.locator(q).innerText();
const wide=n=>page.setViewportSize(n===1600?{width:1600,height:900}:{width:1280,height:720});
await wide(1280);await start('7');
if(!part||part==='1'){                     // gear and help
  await run(()=>{ff(1100)});await page.keyboard.press('Escape');await wait(100);
  await page.click('#bMenu');await page.click('text=Save and leave');await page.click('text=How to play');await wait(200);await snap('sc-help');ok(await page.locator('.tips section').count()===6,'six short help cards');await page.keyboard.press('Escape');
  await page.click('text=New run');
  for(const w of [1600,1280]){await wide(w);await wait(300);await snap('sc-gear'+w);const r=await run(()=>({cards:document.querySelectorAll('.gear button').length,over:[...document.querySelectorAll('.gear span,.gear b,.kits span,.tell p')].filter(e=>e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).display!=='inline').length,tall:document.querySelector('#front').scrollHeight-innerHeight}));ok(r.cards===28&&!r.over&&r.tall<=0,`${w}: 28 cards, nothing cut off, no scrolling ${JSON.stringify(r)}`)}
  await page.click('.kits button:has-text("Fisher")');ok(await page.locator('.gear [aria-pressed=true]').count()===3,'a kit in one click');
  await page.click('.gear [data-k="bow"]');await snap('sc-nofit');ok(/Take out/.test(await text('.tell')),'says what must come out: '+(await text('.tell')).replace(/\n+/g,' '));
  ok(/run ends when you walk in/.test(await text('.ends')),await text('.ends'));await page.click('button:has-text("Walk in")');ok(await run(()=>!!localStorage.getItem('boreal-run-v1')&&!document.getElementById('front').hidden),'one press keeps the old run');await snap('sc-sure');
  await page.click('.acts .go.main');await wait(400);ok(await run(()=>game.day===1&&game.has('gillnet')),'the second press starts the new one');
}
const spot=()=>run(()=>{const s=view.toScreen(game.p.x,game.world.height(game.p.x,game.p.z)+.9,game.p.z);return[s.x,s.y,innerWidth,innerHeight,document.getElementById('panel').hidden?innerWidth:document.getElementById('panel').getBoundingClientRect().left]});
if(!part||part==='2'){                     // panels
  for(const w of [1600,1280]){await wide(w);for(const k of ['Tab','c','j']){await page.keyboard.press(k);await wait(1300);const [x,,,,free]=await spot();ok(Math.abs(x-free/2)<14,`${w} ${k}: he stands at ${Math.round(x)}, the middle of the free part is ${Math.round(free/2)}`);
    if(k==='Tab'){const hit=await run(()=>{const o=[...game.world.near(game.p.x,game.p.z,3.5)].find(o=>!o.gone),w=game.world,q=o||{x:game.p.x+1,z:game.p.z+1},s=view.toScreen(q.x,w.height(q.x,q.z),q.z),g=view.ground(s.x,s.y);return Math.hypot(g.x-q.x,g.z-q.z)});ok(hit<.1,'a screen point still lands on the same ground: '+hit.toFixed(3))}
    await run(()=>{game.say('Somewhere flat, out of the wind, with trees around it. That is what I am after.');game.say('Roof before dark.')});await wait(100);const r=await run(()=>{const a=document.getElementById('says').getBoundingClientRect(),b=document.getElementById('panel').getBoundingClientRect();return[a.left,a.right,b.left]});ok(r[1]<=r[2]&&r[0]>=0,'thoughts beside it, not under it '+r.map(Math.round));await snap(`sc-${k}${w}`);await page.keyboard.press(k);await wait(100)}}
  await page.keyboard.press('Tab');await wait(1000);{const [x,y]=await spot();const a=await run(()=>[game.p.x,game.p.z]);await page.mouse.click(x-90,y+60);await wait(200);const t=await run(()=>[game.current&&game.current.at&&view.toScreen(game.current.at.x,game.world.height(game.current.at.x,game.current.at.z),game.current.at.z)]);ok(!!t[0],'a click beside the panel walks him '+JSON.stringify(t))}
  await run(()=>{game.stop(true);game.t=23*60;game.body.tired=70;game.updateEnv(0);game.lieDown({type:'ground',x:game.p.x,z:game.p.z,rot:1});game.sleep({})});await wait(200);ok(await page.locator('#panel').isHidden(),'falling asleep closes the screen');await run(()=>{game.wake('');game.getUp();game.t=14*60;game.updateEnv(0)});
  await page.keyboard.press('c');await wait(300);ok(await page.locator('.act.main[aria-disabled]').count()===0,'crafting opens on something he can make: '+await text('.recipe h2'));ok(/With what I have/i.test(await page.locator('.recipes h3').first().innerText()),'what he can make is on top');
  await page.click('.recipes button:has-text("Stone hatchet")');await page.click('.need.short >> nth=0');await wait(150);ok(await page.locator('.where').count()===1,'a missing thing says where: '+await text('.where'));await snap('sc-craft');await page.keyboard.press('c');
}
if(!part||part==='3'){                     // the night, the morning, the journal and the end
  await run(async()=>{const F=await import('./src/fire.js');for(const d of [0,1,2])game.weather.day(d).spells=[];game.t=20*60;const f=game.addThing({type:'fire',x:game.p.x+1.5,z:game.p.z,fire:{...F.newFire(),pieces:[1,2,3,4].map(()=>({cls:'split',wet:.05,left:1,lit:true,warm:0})),coals:4,heat:8,everLit:true}});game.first('fire','');game.give('hare',1);game.sitting=true;
    window.fed=0;while(game.day<2&&!game.over){game.update(.25);if(game.hour>20||game.hour<1)f.fire.pieces.forEach(p=>p.left=1);Object.assign(game.body,{quick:900,thirst:.4})}});
  await wait(400);await snap('sc-dawn');console.log('    ',(await text('#front')).replace(/\n+/g,' / '),await run(()=>JSON.stringify(game.journal[1].n)));ok(await run(()=>document.getElementById('day').textContent==='Day 2'),'the corner day matches the card');
  ok(await page.locator('#hud').evaluate(e=>getComputedStyle(e).visibility==='hidden'),'bottom bar and body words are out of the way');await page.keyboard.press('Escape');await wait(100);ok(await run(()=>document.getElementById('front').hidden),'Esc means Keep going');
  await page.click('#day');await wait(400);await snap('sc-journal');console.log('    ',(await text('#panel')).replace(/\n+/g,' / ').slice(0,700));ok(await page.locator('#panel .x').isVisible(),'with a Close button');await page.click('#panel .x');ok(await page.locator('#panel').isHidden(),'which closes it');
  console.log('     journal in the save:',await run(()=>JSON.stringify(game.serialize().state.journal)));
  await run(()=>{game.body.dead='cold'});await wait(600);await snap('sc-death');console.log('    ',(await text('#front')).replace(/\n+/g,' / '));ok(await page.locator('.story dt').count()===1,'the end tells the day that had something in it');
}
console.log(bad?`${bad} FAILED`:'all good');await done();process.exit(bad?1:0);
