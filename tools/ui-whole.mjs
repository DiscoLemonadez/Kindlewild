// The body and crafting screens with winter clothes on, by real mouse. node tools/ui-whole.mjs   Pictures: /tmp/whole-*.jpg
import {page,done,snap,start} from './ui.mjs';
let bad=0;const ok=(c,t)=>{if(!c)bad++;console.log(c?'ok  ':'FAILED',t)},run=(f,a)=>page.evaluate(f,a),wait=n=>page.waitForTimeout(n);
await page.setViewportSize({width:1280,height:720});await start('7');
await run(()=>{for(const id of ['furmitts','hood','vest','liners'])game.give(id,1);game.give('fur',3);game.give('fatlamp',1);game.give('tallow',2);game.give('waterskin',1);game.updateEnv(0)});
await page.keyboard.press('Tab');await wait(900);const rows=()=>page.locator('.row.wear',{hasText:/hood|mittens|vest|liners/i});
await snap('whole-pack');if(!await rows().count()){const b=page.locator('button',{hasText:/^(My )?body/i}).first();await b.click();await wait(500)}
ok(await rows().count()===4,`four pieces to wear: ${(await rows().allInnerTexts()).join(' | ').replace(/\n+/g,' ')}`);
await rows().filter({hasText:/hood/i}).getByRole('button').click();for(let i=0;i<40&&!await run(()=>!!(game.body.wear&&game.body.wear.hood));i++)await wait(150);ok(await run(()=>!!game.body.wear.hood),'one press puts the hood on');
await run(()=>{game.body.wear.vest={wet:.7,stiff:1};game.updateEnv(0)});await wait(700);await rows().first().scrollIntoViewIfNeeded();ok(/stiff/.test((await rows().allInnerTexts()).join(' ')),'a stiff vest says so');await snap('whole-body');await page.keyboard.press('Escape');
await page.keyboard.press('c');await wait(600);const r=page.locator('.recipes button',{hasText:'Fur vest'});ok(await r.count()===1,'the vest is among the recipes');await r.click();await wait(300);await snap('whole-craft');
console.log(bad?`${bad} FAILED`:'all good');await done();process.exit(bad?1:0);
