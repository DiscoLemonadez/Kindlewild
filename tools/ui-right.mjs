// Every column of the right-click menu opens to the right, wherever the click lands.
import {page,done,snap,start,more} from './ui.mjs';
let bad=0;await start('7');
for(const [w,h] of [[1280,720]]){await page.setViewportSize({width:w,height:h});await page.waitForTimeout(500);
 for(const [x,y] of [[100,200],[w/2,h/2],[w-300,h/2],[w-20,h-80]]){await page.mouse.click(x,y,{button:'right'});await page.waitForTimeout(150);
  await more();const g=page.locator('#ctx .col').nth(0).locator('button.sub',{hasText:/^(Ground|Shelter)$/});if(await g.count()){await g.click();const q=page.locator('#ctx .col').nth(1).locator('button.sub');if(await q.count())await q.first().click()}await page.waitForTimeout(120);
  const b=await page.evaluate(()=>[...document.querySelectorAll('#ctx .col')].map(c=>{const r=c.getBoundingClientRect();return[Math.round(r.left),Math.round(r.right)]}));
  const ok=b.every((r,i)=>r[1]<=w&&(!i||r[0]>=b[i-1][1]));if(!ok)bad++;console.log(ok?'ok  ':'FAILED',w,x,JSON.stringify(b));if(w===1280&&x===w-20)await snap('rt');await page.keyboard.press('Escape')}}
await done();process.exit(bad?1:0);
