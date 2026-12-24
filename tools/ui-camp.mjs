// The menus, the crafting screen and the camp pieces, with the real mouse. Part 1: menus and screens. Part 2: building. Part 3: tarp up and down, and a felled tree.
import {page,done,snap,start,act,line} from './ui.mjs';
let bad=0;const ok=(c,t)=>{if(!c)bad++;console.log(c?'ok  ':'FAILED',t)},run=(f,a)=>page.evaluate(f,a),part=process.argv[2];
await page.setViewportSize({width:1280,height:720});await start('7');
const give=o=>run(o=>{for(const k in o)for(let i=0;i<o[k];i++)game.put(k,.1);game.emit('pack')},o), at=(x,z)=>run(([x,z])=>view.toScreen(x,game.world.height(x,z),z),[x,z]);
const flat=()=>run(async()=>{const {menuFor}=await import('./src/actions.js');for(let r=1.6;r<14;r+=.7)for(let a=0;a<6.3;a+=.4){const p={x:game.p.x+Math.sin(a)*r,z:game.p.z+Math.cos(a)*r},e=menuFor(game,p,[],[]).at(-1).entries.find(e=>e.key==='pit');if(e&&!e.why&&![...game.world.near(p.x,p.z,2.2)].some(o=>!o.gone))return [p.x,p.z]}});
const rows=async n=>(await page.locator('#ctx .col').nth(n).locator('button').allInnerTexts()).map(t=>t.replace(/\n/g,' ~ '));
if(!part||part==='1'){
  const tree=await run(()=>{const o=near('spruce')[0];game.p.x=o.x+1.5;game.p.z=o.z+1.8;game._cover=null;game.updateEnv(0);return [o.x,o.z]});
  await run(async()=>{view.zoom=view.zoomTo=20;view.focus.set(game.p.x,game.world.height(game.p.x,game.p.z)+.6,game.p.z);view.lastFill=null;await frames(5)});
  let s=await at(...tree);await page.mouse.click(s.x,s.y,{button:'right'});await page.waitForTimeout(250);await snap('cm1');
  const first=await rows(0);console.log('    ',first.join(' | '));ok(/^Spruce/.test(first[0])&&first.includes('Ground')&&first.at(-1)==='Me','lists the tree, the ground and me');
  ok(await page.locator('#ctx .col').count()===2,'the nearest one is already open');
  await page.locator('#ctx .col').nth(0).locator('button',{hasText:'Ground'}).hover();await page.waitForTimeout(250);console.log('    ',(await rows(1)).join(' | '));
  await page.locator('#ctx .col').nth(1).locator('button',{hasText:'Build'}).hover();await page.waitForTimeout(250);ok(await page.locator('#ctx .col').count()===3,'Ground, then Build, opens a third column');await snap('cm2');
  await page.keyboard.press('ArrowDown');await page.keyboard.press('Escape');ok(await page.locator('#ctx').isHidden(),'Esc closes it');
  await page.keyboard.press('Tab');await page.waitForTimeout(300);ok(await page.locator('#panel').getAttribute('data-shows')==='pack','Tab opens the pack');await snap('cm3');
  await page.click('.screens button:has-text("Body")');await page.waitForTimeout(300);ok(await page.locator('.vital').count()>8,'the body in words');ok(!/°F|kcal|\d L/.test(await page.locator('.vitals').innerText()),'no body numbers');await snap('cm4');
  await page.keyboard.press('Tab');ok(await page.locator('#panel').isHidden(),'Tab closes it');await page.keyboard.press('Tab');await page.waitForTimeout(200);ok(await page.locator('#panel').getAttribute('data-shows')==='body','and comes back to the same screen');
  await page.keyboard.press('c');await page.waitForTimeout(300);ok(await page.locator('.cards button').count()>18,'C opens crafting');await page.click('.cards button:has-text("Raised bed")');await snap('cm5');
  await page.keyboard.press('c');await run(()=>{game.say('The clouds are building in the west.');game.say('I cannot stop shivering.','bad')});await page.waitForTimeout(200);await snap('cm6');
}
if(!part||part==='2'){
  await run(()=>{game.gain('carving',3)});
  await give({split:1,round:2,sticks:3});let p=await flat();
  await page.keyboard.press('c');await page.click('.cards button:has-text("Wooden shovel")');await page.click('.act.main');await run(()=>idle());ok(await run(()=>game.has('shovel')),'shovel carved from the crafting screen');
  await page.click('.cards button:has-text("Raised bed")');await page.click('.act.main');ok(await page.locator('#tie').isVisible(),'asks where: '+(await page.locator('#tie').innerText()).replace(/\n/g,' | '));
  await run(async()=>{await frames(3);view.zoom=view.zoomTo=15;view.focus.set(game.p.x,game.world.height(game.p.x,game.p.z)+.6,game.p.z);view.lastFill=null;await frames(4)});
  let s=await at(...p);await page.mouse.move(s.x,s.y);await page.waitForTimeout(500);await page.mouse.click(s.x,s.y);await run(()=>idle());
  ok(await run(()=>{const t=game.things.find(t=>t.logs);return t&&t.slats===2}),'raised bed: logs, then sticks, in one go');
  await give({boughs:3});await act(p,/Lay down boughs/);ok(await run(()=>game.things.find(t=>t.logs).bed)>1,'boughs on top');
  p=await flat();await act(p,'Dig a hole');ok(await run(()=>game.things.some(t=>t.type==='pit')),'hole dug');await run(()=>{const t=game.things.find(t=>t.type==='pit');game.p.x=t.x+1.4;game.p.z=t.z+.6;game._cover=null});p=await run(()=>{const t=game.things.find(t=>t.type==='pit');return [t.x,t.z]});await act(p,'Dig deeper');ok(await run(()=>game.things.find(t=>t.type==='pit').depth)===3,'dug all the way in one go');
  await run(async()=>{view.zoom=view.zoomTo=15;await frames(20)});await snap('cm7');await act(p,'Make it a fire pit');ok(await run(()=>game.things.some(t=>t.type==='fire'&&t.pit)),'fire pit');
  await give({cord:2,twigs:1,stone:2,sticks:1});p=await flat();await act(p,'Set a snare');ok(await run(()=>game.things.some(t=>t.trap==='snare')),'snare set');
  await run(()=>{const t=game.things.find(t=>t.trap);t.n=1;t.caught='hare';t.counted=true;t.since=game.t;game.touch(t)});await act(p,'Check it');ok(await run(()=>game.has('hare')),'a hare');
  await run(async()=>{const {itemMenu}=await import('./src/actions.js');game.order(itemMenu(game,game.stack('hare')).entries.find(e=>/Clean/.test(e.label)));idle();const f=game.things.find(t=>t.type==='fire').fire;f.heat=6;f.coals=5;f.pieces=[1,2,3].map(()=>({cls:'split',wet:.1,left:1,lit:true,warm:1}))});
  const f=await run(()=>{const t=game.things.find(t=>t.type==='fire');return [t.x,t.z]});await act(f,'Roast the raw meat');ok(await run(()=>game.count('cooked'))===3,'cleaned and roasted, three pieces');
  await run(async()=>{view.zoom=view.zoomTo=15;await frames(20)});await snap('cm8');
}
if(!part||part==='3'){
  const pair=await run(async()=>{const S=await import('./src/shelter.js');const A=S.anchorsNear(game,game.p.x,game.p.z,30);for(const a of A)for(const b of A)if(a.id<b.id&&a.kind==='spruce'&&!S.whyNot(game,'tarp',a,b)){game.order(S.hang(game,'tarp',a,b));idle();return [[a.x,a.z],[b.x,b.z]]}});
  await run(async()=>{view.zoom=view.zoomTo=20;await frames(4)});
  await act(pair[0],'Take the tarp down');ok(await run(()=>game.has('tarp')&&!game.things.some(t=>t.type==='tarp')),'taken down from the tree it hung on');
  await act(pair[0],/Chop it down, steady/);ok(await run(()=>game.things.some(t=>t.type==='trunk')),'tree felled');await page.waitForTimeout(2500);
  const mid=await run(()=>{const t=game.things.find(t=>t.type==='trunk');return [t.x+Math.sin(t.rot)*4,t.z+Math.cos(t.rot)*4]});
  await act(mid,/Hack off boughs/);ok(await run(()=>game.count('boughs'))>2,'boughs, hacked off in one go: '+await run(()=>game.count('boughs')));await run(async()=>{await frames(10)});await snap('cm9');
  await act(mid,/into lengths/);console.log('    ',await run(()=>JSON.stringify({round:game.count('round'),left:game.things.find(t=>t.type==='trunk')?.rounds,log:game.log.at(-1).text})));await snap('cm10');
}
// Water: fold bark, fill it at the stream, boil it with hot stones, pour it over; and a steel bottle straight on the fire.
if(!part||part==='4'){
  await run(()=>{game.give('bark',2,.05);game.give('stone',4,0);game.put('steel',0);game.put('bottle',0)});
  await page.keyboard.press('c');await page.click('.recipes button:has-text("Bark container")');await page.waitForTimeout(300);await snap('cw1');
  await page.locator('#panel button',{hasText:/^(Make|Start)/}).first().click();await run(()=>idle());ok(await run(()=>game.has('barkpot')),'bark container made from the crafting screen');await page.keyboard.press('Escape');
  await run(async()=>{const f=(k,ok)=>{let b;for(let x=-60;x<=60;x+=1)for(let z=-60;z<=60;z+=1){const X=game.p.x+x,Z=game.p.z+z,d=Math.hypot(x,z);if(ok(game.world.bank(X,Z),X,Z)&&(!b||d<b.d))b={d,x:X,z:Z}}return b};
    const w=window.water=f('w',b=>b<.2&&b>-.6),l=f('l',(b,X,Z)=>b>1&&b<1.6&&Math.hypot(X-w.x,Z-w.z)<3);game.p.x=l.x;game.p.z=l.z;game._cover=null;view.zoom=view.zoomTo=15;await frames(4)});
  const w=await run(()=>[water.x,water.z]),bankside=await run(()=>[game.p.x+(water.x-game.p.x)*.2,game.p.z+(water.z-game.p.z)*.2]);await act(bankside,'Fill the bark container');await act(w,'Fill the steel bottle');ok(await run(()=>game.stack('barkpot').water>1&&game.stack('steel').water===1),'both filled at the stream');
  const f=await run(async()=>{for(const d of [0,1,2])game.weather.day(d).spells=[];let a=0,x,z;do{a+=.4;x=game.p.x+Math.sin(a)*(1+a/6);z=game.p.z+Math.cos(a)*(1+a/6)}while(game.world.bank(x,z)<1.2&&a<20);const t=game.addThing({type:'fire',x,z,fire:{pieces:[1,2,3,4].map(()=>({cls:'split',wet:.05,left:1,lit:true,warm:0})),coals:4,heat:8,smoke:0,wind:2,banked:false,stones:0,stoneHeat:0,everLit:true}});await frames(4);return [t.x,t.z]});
  await act(f,'Set four stones');const t0=await run(()=>window.t0=game.t);await run(()=>{const t=game.things.find(t=>t.type==='fire');while(t.fire.stoneHeat<.76&&game.t<window.t0+60&&!game.over)ff(.5)});console.log('     stones hot after',(await run(()=>game.t)-t0).toFixed(1),'game minutes');
  await act(f,/hot stones/);ok(await run(()=>game.stack('barkpot').clean),'boiled in bark');await snap('cw2');
  await act(f,/steel bottle/);ok(await run(()=>game.stack('steel').clean),'boiled in the steel bottle');
  await run(async()=>{const {itemMenu}=await import('./src/actions.js');const m=itemMenu(game,game.stack('barkpot'));const e=(m.entries||m[0].entries).find(e=>/Pour it into the water bottle/.test(e.label));game.order(e);idle()});
  ok(await run(()=>{const b=game.stack('bottle'),k=game.stack('barkpot');return b.clean&&b.water===1&&Math.abs(k.water-.2)<.01}),'poured into the water bottle, still boiled');
}
// Stone tools and bark string, by mouse.
if(part==='5'){
  await run(()=>{for(const [i,n] of [['strips',4],['chert',1],['slate',1],['sandstone',1],['stone',2],['sticks',2],['cord',2],['flake',2],['stoneknife',1],['slateknife',1],['hatchet',1]])game.give(i,n,.1)});
  await page.keyboard.press('i');await page.waitForTimeout(300);await page.click('[data-grid="front"], button:has-text("Front")').catch(()=>{});await page.waitForTimeout(300);await snap('cs1');await page.keyboard.press('c');await page.waitForTimeout(300);await page.click('.recipes button:has-text("Stone hatchet")');await page.waitForTimeout(300);await snap('cs2');
  await page.click('.recipes button:has-text("Stone flakes")');await page.click('#panel button.main');await run(()=>idle());ok(await run(()=>game.count('flake'))===5,'flakes struck from the crafting screen');await page.keyboard.press('Escape');
  const w=await run(async()=>{const o=[...game.world.near(game.p.x,game.p.z,110)].filter(o=>o.kind==='willow'&&game.world.bank(o.x,o.z)>1).sort((a,b)=>Math.hypot(a.x-game.p.x,a.z-game.p.z)-Math.hypot(b.x-game.p.x,b.z-game.p.z))[0];game.p.x=o.x+1;game.p.z=o.z+.6;view.zoom=view.zoomTo=15;await frames(4);return [o.x,o.z]});
  await act(w,'Strip the bark');ok(await run(()=>game.count('strips'))>=6,'willow bark stripped');
  await run(async()=>{for(const i of ['chert','slate','sandstone','flake','hatchet'])game.drop(i,2,.1,undefined,game.p.x-.8,game.p.z+.4);view.zoom=view.zoomTo=8;await frames(12)});await snap('cs3');
}
// One rock, many uses: from its own menu, and how it all looks.
if(part==='6'){
  const at=await run(async()=>{const S=await import('./src/shelter.js'),{menuFor}=await import('./src/actions.js');for(const d of [0,1])game.weather.day(d).spells=[];let hit;const A=S.anchorsNear(game,game.p.x,game.p.z,45);
    for(const a of A)for(const b of A)if(!hit&&a.id<b.id&&!S.whyNot(game,'tarp',a,b)){const t=S.between('tarp',a,b),v=S.across(t),x=t.x-v.x*2.4,z=t.z-v.z*2.4;const e=menuFor(game,{x,z},[],[]).at(-1).entries.find(e=>/Clear a place/.test(e.label));if(e&&!e.why&&!S.blockedBy(game,t,-1.6,1.6))hit={a,b,x,z,v:[v.x,v.z]}}
    game.p.x=hit.x-hit.v[0]*1.3;game.p.z=hit.z-hit.v[1]*1.3;game.order(S.hang(game,'tarp',hit.a,hit.b));idle();const t=game.things.find(t=>t.type==='tarp');t.side=1;game.touch(t);
    const f=await import('./src/fire.js');game.addThing({type:'fire',x:hit.x,z:hit.z,fire:{...f.newFire(),pieces:[1,2,3].map(()=>({cls:'split',wet:.05,left:1,lit:true,warm:0})),coals:3,heat:7}});game.p.x=hit.x-hit.v[0]*1.3;game.p.z=hit.z-hit.v[1]*1.3;game._cover=null;for(let i=0;i<9;i++)game.give('stone',1,0);view.zoom=view.zoomTo=11;await frames(6);return [hit.x,hit.z,hit.v]});
  await page.keyboard.press('i');await page.click('button:has-text("Front")').catch(()=>{});await page.waitForTimeout(300);const tile=page.locator('[data-grid] .tile[aria-label*="Stone" i]').first();await tile.click();await page.waitForTimeout(200);
  await page.locator('#ctx button.sub',{hasText:'Use it for'}).click();await page.waitForTimeout(300);await snap('cu1');
  await page.locator('#ctx button',{hasText:'Ring the fire with stones'}).first().click();await page.keyboard.press('Escape');await run(()=>idle());ok(await run(()=>game.things.find(t=>t.type==='fire').fire.ring===1),'hearth ringed from the stone itself');
  await run(async()=>{const t=game.things.find(t=>t.type==='tarp');const {menuFor}=await import('./src/actions.js');let e=menuFor(game,t,[],[t]).flatMap(m=>m.entries).find(e=>/Weigh the tarp/.test(e.label));game.order(e);idle();const f=game.things.find(t=>t.type==='fire');game.addThing({type:'cairn',x:f.x+1.6,z:f.z+.9});if(document.getElementById('panel').hidden===false)document.querySelector('#panel header button:last-child')?.click();view.zoom=view.zoomTo=11;view.focus.set(f.x,game.world.height(f.x,f.z),f.z);await frames(20)});await page.waitForTimeout(500);await snap('cu2');
}
console.log(bad?`${bad} FAILED`:'all good');await done();process.exit(bad?1:0);
