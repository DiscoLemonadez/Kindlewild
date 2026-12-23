// The same spot in many lights.
import {page,base,done,snap} from './shot.mjs';
await page.goto(base+'/test.html?seed='+(process.argv[2]||3));await page.waitForFunction('window.ready',null,{timeout:60000});
const set=[['noon',13,.1,0],['golden',21,.1,0],['overcast',14,1,0],['storm',15,1,1],['dusk',22.7,.2,0],['moon',25.5,0,0],['dark',25.5,1,0]];
for(const [n,h,c,r] of set){await page.evaluate(([h,c,r])=>{g.t=h*60+(h==25.5?1440*(window.moonDay||0):0);const o=g.weather.at.bind(g.weather);g.env.weather={...g.env.weather,cloud:c,rain:r,wind:r?16:4};g.fuel.fine=r?.8:.1;if(h==25.5)g.weather.moon=()=>({light:c?0:1,alt:.8,az:.6});step(4,.1)},[h,c,r]).catch(e=>{throw e});await snap('l_'+n);}
await done();
