import {Game} from '../src/game.js'; import {menuFor,itemMenu,selfMenu} from '../src/actions.js'; import * as B from '../src/body.js'; import {fireWords} from '../src/fire.js';
const seed=+process.argv[2]||7, style=process.argv[3]||'good';
const g=new Game({seed,kit:['axe','ferro','tarp']});
const clock=()=>`D${g.day} ${String(g.hour|0).padStart(2,0)}:${String(g.t%60|0).padStart(2,0)}`;
g.on((t,d)=>{ if(t==='say')console.log(clock(),d.tone?'!':' ',d.text); if(t==='over')console.log('OVER',d);});
const run=(max=4000)=>{let i=0; while((g.current||g.queue.length||g.asleep)&&!g.over&&i++<max*10)g.update(.1); if(i>=max*10)console.log('TIMEOUT',g.current&&g.current.label)};
const objs=(kind,r=60,ok=()=>true)=>[...g.world.near(g.p.x,g.p.z,r)].filter(o=>o.kind===kind&&ok(o)).sort((a,b)=>Math.hypot(a.x-g.p.x,a.z-g.p.z)-Math.hypot(b.x-g.p.x,b.z-g.p.z));
const pick=(grp,re)=>{const e=grp.entries.find(e=>re.test(e.label)); if(!e){return 'no entry '+re} if(e.why)return e.why; g.order(e); run(); return null};
const doObj=(kind,re)=>{for(const o of objs(kind)){const r=pick(menuFor(g,o,[o],[])[0],re); if(!r)return true;} console.log('FAILED',kind,String(re));return false};
const doThing=(t,re)=>{const r=pick(menuFor(g,t,[],[t])[0],re); if(r)console.log('  x',String(re),r); return !r};
const doGround=(at,re)=>{const m=menuFor(g,at,[],[]);const r=pick(m[m.length-1],re); if(r)console.log('  x',String(re),r); return !r};
const item=(id,re)=>{const m=itemMenu(g,g.goods().find(s=>s.id===id));m.entries.sort((a,b)=>/every one/.test(b.label)-/every one/.test(a.label));const r=pick(m,re); if(r)console.log('  x',id,String(re),r); return !r};
const stat=l=>console.log(`--- ${l}: ${clock()} core ${B.coreF(g.body).toFixed(1)} quick ${g.body.quick|0} thirst ${g.body.thirst.toFixed(2)} tired ${g.body.tired|0} wet ${B.wetness(g.body).toFixed(2)} breath ${g.body.breath|0} mood ${g.body.mood|0} fear ${g.body.fear|0} load ${g.load().toFixed(0)} air ${g.env.temp.toFixed(0)}F wind ${g.env.wind.toFixed(1)} fire ${g.env.fire.toFixed(0)}W | ${B.feelings(g.body).map(f=>f.word).join(', ')}`);
const spot=()=>{for(let r=2;r<25;r+=1)for(let a=0;a<6.3;a+=.5){const at={x:home.x+Math.sin(a)*r,z:home.z+Math.cos(a)*r};const m=menuFor(g,at,[],[]).at(-1);const e=m.entries.find(e=>/Clear a place/.test(e.label));if(e&&!e.why&&g.thingsNear(at.x,at.z,3).length===0)return at}};
const home={x:g.p.x,z:g.p.z}; stat('start');
if(style==='nothing'){ g.t=22.9*60;g.body.tired=65;g.updateEnv(0); doGround({x:g.p.x+1,z:g.p.z},/^Sleep/);for(let i=0;i<8&&!g.over;i++){stat('woke');doGround({x:g.p.x+1,z:g.p.z},/^Sleep/);} stat('end'); process.exit()}
if(style==='wet'){ g.t=22.9*60;g.body.tired=65;g.updateEnv(0); for(const k in g.body.worn)g.body.worn[k]=.5; doGround({x:g.p.x+1,z:g.p.z},/^Sleep/);for(let i=0;i<60&&!g.over;i++){doGround({x:g.p.x+1,z:g.p.z},/^Sleep/);if(i%10==0)stat('woke')} stat('end'); process.exit()}
doObj('birch',/loose bark/);doObj('birch',/loose bark/);doObj('spruce',/dead twigs/);doObj('spruce',/dead twigs/);
doObj('snag',/thicker/);doObj('snag',/thicker/);stat('kindling');
doObj('snag',/steady/);let tr=g.things.find(t=>t.type==='trunk');for(let i=0;i<9&&tr&&!tr.gone&&tr.rounds;i++)if(!doThing(tr,/into lengths/))break;while(g.has('round')&&g.pack.some(s=>s.id==='round'))item('round',/every one|Put it down/);
stat('hauled');let p;const wood=()=>g.things.find(t=>t.type==='pile'&&t.items.some(i=>i.id==='round'));
while(p=wood())if(!doThing(p,/Split/))break; stat('split');
const fs=spot();doGround(fs,/Clear/);const f=g.things.find(t=>t.type==='fire');
doThing(f,/birch bark/);doThing(f,/twigs/);doThing(f,/twigs/);
let hut; if(style==='good'){doObj('sapling',/Cut it down/);let q=g.things.find(t=>t.type==='pile'&&t.items.some(i=>i.id==='pole'));if(q){doThing(q,/long pole/);doThing(q,/boughs/);}
const hs=(()=>{const a=Math.atan2(home.x-fs.x,home.z-fs.z);for(let i=0;i<6.3;i+=.4){const at={x:fs.x+Math.sin(a+i)*2.6,z:fs.z+Math.cos(a+i)*2.6};const e=menuFor(g,at,[],[]).at(-1).entries.find(e=>/debris hut/.test(e.label));if(e&&!e.why)return at}})();
doGround(hs,/debris hut/);hut=g.things.find(t=>t.type==='hut');
for(let i=0;i<3;i++){while(g.count('sticks')<2)if(!doObj('litter',/Gather/))break;doThing(hut,/ribs/)} stat('ribs');
for(let i=0;i<2;i++){while(g.count('twigs')<2)if(!doObj('spruce',/dead twigs/))break;doThing(hut,/brush/)}
while(hut.debris<8){if(!g.has('debris'))doGround({x:hut.x+3,z:hut.z},/Rake/);if(!doThing(hut,/Pile on/))break}stat('debris');
while(hut.bed<3){if(!g.has('boughs'))doObj('spruce',/boughs/);if(!doThing(hut,/boughs for a bed/))break}stat('bed');}
while(!g.has('sticks'))doObj('litter',/Gather/);
for(let i=0;i<8;i++){if(f.fire.pieces.some(p=>p.lit))break;if(!f.fire.pieces.some(p=>p.cls==='tinder'))doThing(f,/birch bark/);doThing(f,/ferro/)}
doThing(f,/twigs/);doThing(f,/sticks/);const wait=(m)=>{const e=g.t+m;while(g.t<e&&!g.over)g.update(.1)};
wait(4);console.log(fireWords(f.fire),f.fire.heat.toFixed(1));wait(4);doThing(f,/sticks/);
const wp=()=>g.things.find(t=>t.type==='pile'&&t.items.some(i=>i.id==='split'));if(wp())doThing(wp(),/split wood/);
wait(8);doThing(f,/split wood/);doThing(f,/split wood/);wait(15);console.log(fireWords(f.fire),f.fire.heat.toFixed(1));stat('fire');
g.order(menuFor(g,f,[],[f])[0].entries.find(e=>/Sit by/.test(e.label)));while(g.hour<22.6&&g.hour>5&&!g.over){wait(30);if(f.fire.heat<7&&g.has('split')){doThing(f,/split wood/);g.order(menuFor(g,f,[],[f])[0].entries.find(e=>/Sit by/.test(e.label)));}}stat('evening');
for(let i=0;i<14&&!g.over&&!(g.day>1&&g.hour>6);i++){ if(hut)doThing(hut,/feed the fire|^Sleep$/);else doGround({x:f.x+1.9,z:f.z},/feed the fire|^Sleep$/);stat('woke '+fireWords(f.fire).slice(0,40)); if(g.has('split')&&f.fire.heat<4){doThing(f,/split wood/);if(g.has('split'))doThing(f,/split wood/)}}
stat('end');console.log(g.stats, JSON.stringify(g.serialize()).length);
