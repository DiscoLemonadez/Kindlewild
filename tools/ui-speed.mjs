// The 1x, 2x and 5x buttons: the whole game runs that much faster, and trouble or sleep brings it back.
import {page,done,start} from './ui.mjs';
const ok=(c,t)=>console.log(c?'ok  ':'FAILED',t),run=f=>page.evaluate(f),lit=()=>page.locator('#speed .on').textContent();
await start('7');await run(()=>{const u=game.update.bind(game);window.n=0;window.f=0;game.update=d=>{n++;u(d)};const l=()=>{f++;requestAnimationFrame(l)};requestAnimationFrame(l)});
const rate=async()=>{await run(()=>{n=0;f=0});await page.waitForTimeout(2500);return run(()=>n/f)};
ok(await lit()==='1x','starts at 1x');const one=await rate();for(const x of [2,5]){await page.hover('#speedNow');await page.click(`#speed [data-x="${x}"]`);const r=await rate();ok(Math.abs(r/one-x)<x*.12&&await lit()===x+'x',`${x}x runs ${(r/one).toFixed(2)} times as many steps`)}
await page.keyboard.press('t');ok(await lit()==='1x','T goes round to 1x');await page.keyboard.press('t');ok(await lit()==='2x','and on to 2x');
for(const [k,x] of [['4','5x'],['3','2x'],['2','1x']]){await page.keyboard.press(k);ok(await lit()===x,`${k} is ${x}`)}
await page.keyboard.press('1');await run(()=>{n=0;window.t0=game.t});await page.waitForTimeout(700);ok(await run(()=>n===0&&game.t===t0&&!!document.querySelector('#speed [data-x="0"].on')),'1 pauses');await page.keyboard.press('2');ok(await lit()==='1x','2 goes on again');
await page.keyboard.press('x');ok(await run(()=>game.p.pace)==='hike','X changes pace');
await run(()=>game.say('I cannot stop shivering.','bad'));ok(await lit()==='1x','bad news brings it back to 1x');
await page.hover('#speedNow');await page.click('#speed [data-x="5"]');await run(()=>{game.lieDown({type:'ground',x:game.p.x,z:game.p.z,rot:1});game.sleep({})});ok(await lit()==='1x','so does falling asleep');await run(()=>game.wake(''));
await page.setViewportSize({width:1280,height:720});await page.waitForTimeout(400);await page.screenshot({path:'/tmp/speed.jpg',type:'jpeg'});await done();
