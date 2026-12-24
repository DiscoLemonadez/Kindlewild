import {page,done,snap,start,act} from './ui.mjs';
await start('7');
const give=await page.evaluate(()=>{game.give('bark',2,.05);game.give('twigs',3,.1);game.give('sticks',4,.1);return game.pack.map(s=>s.id+s.n).join()});console.log(give);
const spot=await page.evaluate(async()=>{const {menuFor}=await import('/src/actions.js');for(let r=1.5;r<9;r++)for(let a=0;a<6.3;a+=.5){const at={x:game.p.x+Math.sin(a)*r,z:game.p.z+Math.cos(a)*r};const e=menuFor(game,at,[],[]).flatMap(g=>g.entries).find(e=>/Clear a place/.test(e.label));if(e&&!e.why)return[at.x,at.z]}});
await act(spot,'Clear a place');const f=await page.evaluate(()=>{const t=game.things.find(t=>t.type==='fire');return[t.x,t.z]});
await act(f,/^Lay birch bark/);await act(f,'twigs');for(let i=0;i<4;i++){if(await page.evaluate(()=>game.things.find(t=>t.type==='fire').fire.pieces.some(p=>p.lit)))break;await act(f,'ferro')}
await page.evaluate(()=>game.give('twigs',3,.1));await act(f,'twigs');await act(f,'sticks');await page.evaluate(()=>{ff(4)});await page.waitForTimeout(800);await snap('ua1');
await done();
