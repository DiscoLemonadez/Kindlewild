import {page,done,snap,start} from './ui.mjs';
const t0=page.goto; await start('42');
await page.keyboard.press('i');await page.waitForTimeout(400);await snap('uc1');await page.keyboard.press('i');await page.keyboard.press('b');await page.waitForTimeout(400);await snap('uc2');await page.keyboard.press('b');
const p0=await page.evaluate(()=>game.stats.walked);await page.keyboard.down('d');await page.waitForTimeout(1800);await page.keyboard.up('d');console.log('keys walked',await page.evaluate(()=>game.stats.walked)-p0);
await page.mouse.click(520,190);await page.waitForTimeout(300);console.log('click walk',await page.evaluate(()=>game.current&&game.current.label));
for(const l of ['Rake up','Check the sky']){await page.mouse.click(400,290,{button:'right'});await page.keyboard.down('Shift');await page.locator('#ctx button',{hasText:l}).first().click();await page.keyboard.up('Shift')}
await page.waitForTimeout(300);console.log('queue',await page.evaluate(()=>[game.current&&game.current.label,...game.queue.map(q=>q.label)].join(' > ')));await snap('uc3');
await page.keyboard.press('Escape');console.log('esc',await page.evaluate(()=>[!!game.current,game.queue.length]+''));await page.keyboard.press('Escape');await page.waitForTimeout(300);await snap('uc4');console.log((await page.locator('#front').innerText()).slice(0,60));
await page.keyboard.press('Escape');console.log('resumed',await page.evaluate(()=>document.getElementById('front').hidden));
await page.setViewportSize({width:760,height:900});await page.waitForTimeout(500);await page.mouse.click(380,500,{button:'right'});await page.waitForTimeout(500);await snap('uc5');
await done();
