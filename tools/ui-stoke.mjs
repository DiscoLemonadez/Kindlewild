// Feeding a fire for the night with one click, from wood stacked beside it.
import {page,done,snap,start,act,line} from './ui.mjs';
await start('7');await page.setViewportSize({width:1280,height:720});
const at=await page.evaluate(async()=>{const {menuFor}=await import('/src/actions.js'),F=await import('/src/fire.js');for(const d of [0,1])game.weather.day(d).spells=[];for(let r=1.5;r<9;r++)for(let a=0;a<6.3;a+=.5){const x=game.p.x+Math.sin(a)*r,z=game.p.z+Math.cos(a)*r,e=menuFor(game,{x,z},[],[]).at(-1).entries.find(e=>/Clear a place/.test(e.label));if(e&&!e.why){const f=F.newFire();F.addFuel(f,'sticks',.1);F.addFuel(f,'sticks',.1);f.pieces.forEach(p=>p.lit=true);f.coals=2;f.heat=6;f.everLit=true;game.addThing({type:'fire',x,z,fire:f});game.p.x=x;game.p.z=z+1.3;game.drop('split',10,.1,undefined,x+1.3,z);game.drop('round',2,.1,undefined,x+1.3,z);view.zoom=view.zoomTo=11;await frames(5);return[x,z]}}});
await page.evaluate(async()=>{await frames(3);view.focus.set(game.p.x,game.world.height(game.p.x,game.p.z)+.6,game.p.z);view.lastFill=null;await frames(3)});
const s=await page.evaluate(([x,z])=>view.toScreen(x,game.world.height(x,z),z),at);await page.mouse.click(s.x,s.y,{button:'right'});await (await line('last the night')).hover();await page.waitForTimeout(500);await snap('st1');await page.keyboard.press('Escape');
await act(at,'last the night');const n=await page.evaluate(()=>game.things.find(t=>t.type==='fire').fire.pieces.length);console.log(n>=8?'ok   one click laid':'FAILED laid',n);await page.waitForTimeout(800);await snap('st2');
await done();process.exit(n>=8?0:1);
