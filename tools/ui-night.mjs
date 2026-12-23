import {page,done,snap,start} from './ui.mjs';
await start('3');
await page.evaluate(()=>{game.t=22.9*60;game.body.tired=65;game.updateEnv(0)});
await page.mouse.click(440,270,{button:'right'});await page.locator('#ctx button',{hasText:'Sleep'}).last().click();
await page.waitForTimeout(2500);await snap('ub1');console.log(await page.evaluate(()=>JSON.stringify([game.asleep,game.t,document.querySelector('#night').hidden])));
for(let i=0;i<14;i++){const s=await page.evaluate(()=>{for(let i=0;i<2500&&game.day<2&&!game.over;i++)game.update(.1);if(!game.asleep&&!game.lying){}return[game.day,game.asleep,!!game.over,game.t]});if(s[0]>1||s[2])break;if(!s[1]){await page.mouse.click(440,270,{button:'right'});const b=page.locator('#ctx button',{hasText:/^Sleep/}).last();if(await b.count())await b.click();await page.waitForTimeout(200)}}
await page.waitForTimeout(800);await snap('ub2');console.log((await page.locator('#front').innerText()).replace(/\n/g,' / '));
await page.click('text=Save and leave');await page.waitForTimeout(500);await page.reload();await page.waitForSelector('text=Continue',{timeout:50000});await page.click('text=Continue');await page.waitForTimeout(800);console.log('after reload day',await page.evaluate(()=>game.day+' '+game.t+' '+game.pack.map(s=>s.id)));
await page.evaluate(()=>{game.body.coreJ!==undefined;console.log(Object.keys(game.body).join())});
await page.evaluate(()=>{game.body.thirst=99;for(let i=0;i<60&&!game.over;i++)game.update(.1)});await page.waitForTimeout(500);await snap('ub3');console.log((await page.locator('#front').innerText()).replace(/\n/g,' / ')); 
await done();
