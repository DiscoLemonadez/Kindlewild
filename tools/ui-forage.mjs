// Late wild food through the real menus, and how the new food looks in the pack: node tools/ui-forage.mjs
import {page,done,snap,start,act} from './ui.mjs';
const ok=(c,t)=>console.log(c?'ok  ':'FAILED',t),run=f=>page.evaluate(f);
await page.setViewportSize({width:1280,height:720});await start('7');
await run(()=>{game.t=40*1440+12*60;game.weather.at=()=>({temp:48,rain:0,snow:0,coming:0,cloud:.3,wind:2,from:0});game._cover=null;game.updateEnv(0);ff(1);game.body.quick=900});
const at=await run(async()=>{const {crop}=await import('./src/forage.js'),w=game.world;for(let r=2;r<30;r+=1)for(let a=0;a<6.3;a+=.4){const x=game.p.x+Math.sin(a)*r,z=game.p.z+Math.cos(a)*r;if(w.bank(x,z)>9&&w.open(x,z)<.5&&crop(game,'cranberries',{x,z},w.bank(x,z),1-w.open(x,z))>1&&![...w.near(x,z,1.6)].length){game.p.x=x+1.2;game.p.z=z;game._cover=null;game.updateEnv(0);return [x,z]}}});
await page.waitForTimeout(400);if(await page.locator('text=Keep going').isVisible())await page.click('text=Keep going');          // his page for the day before
let n=0;for(let i=0;i<3&&!n;i++){ok(await act([at[0]-i*1.5,at[1]],'Look for cranberries'),'the line is in the ground menu');n=await run(()=>game.count('cranberries'))}
await run(()=>{for(const [i,n] of [['cranberries',3],['hips',3],['innerbark',2],['grayling',2],['fish',1],['bigfish',1],['berries',3]])for(let k=0;k<n;k++)game.put(i,.05);game.tidy()});
await page.keyboard.press('i');await page.waitForTimeout(400);await snap('forage-pack');
ok(await run(()=>['cranberries','hips','innerbark','grayling','bigfish'].every(id=>game.has(id))),'all of it fits in the pack');
await done();
