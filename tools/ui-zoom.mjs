// Farthest zoom, and the cost of drawing it.
import {page,done,snap,start} from './ui.mjs';
await start('7');await page.mouse.move(200,200);for(let i=0;i<9;i++)await page.mouse.wheel(0,400);await page.waitForTimeout(6000);await snap('ud1');console.log(await page.evaluate(()=>JSON.stringify([view.zoom,view.r.info.render,view.tiles.size])));await done();
