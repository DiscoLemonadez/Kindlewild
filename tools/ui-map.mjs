// The bark map in the real page: a few days' wandering drawn on it, opened with M, looked at, and closed again.
// node tools/ui-map.mjs <out folder>. SEED=n for other land, MANY=n for how many places he has walked to, SCALE=2 for sharp pictures.
import fs from 'fs'; import {page as p,start,done} from './ui.mjs';
const out=process.argv[2]||'/tmp/nav',ok=(c,t)=>console.log(c?'ok  ':'FAILED',t);fs.mkdirSync(out,{recursive:true});
if(process.env.SCALE){const s=await p.context().newCDPSession(p);await s.send('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:+process.env.SCALE,mobile:false});}
await p.setViewportSize({width:1280,height:720}); await start(process.env.SEED||'7');
  await p.evaluate(async many=>{const N=await import('./src/nav.js'),{newFire}=await import('./src/fire.js'),g=game;g.weather.at=()=>({temp:50,rain:0,snow:0,coming:0,cloud:.2,wind:2,from:0,fog:0});
    const c0={x:g.p.x,z:g.p.z};g.addThing({type:'hut',x:c0.x+2,z:c0.z+2,rot:0,ribs:1,lattice:1,debris:8,debrisWet:0,bed:3,bedWet:0,door:1});
    const go=(x,z)=>{let n=0;while(Math.hypot(x-g.p.x,z-g.p.z)>3&&n++<900){const a=Math.atan2(x-g.p.x,z-g.p.z)+Math.sin(n/14)*.5;g.t=14*60;g.p.x+=Math.sin(a)*2;g.p.z+=Math.cos(a)*2;g.stats.walked+=2;g._cover=null;g.updateEnv(0);N.stepNav(g,.5);if(n%26===0&&g.things.length<18)g.addThing({type:n%52?'blaze':'cairn',tree:'x',kind:'spruce',scale:1,x:g.p.x,z:g.p.z,rot:0})}};
    const ps=(g.world.places?g.world.places.around(c0.x,c0.z,620):[]).sort((a,b)=>Math.hypot(a.x-c0.x,a.z-c0.z)-Math.hypot(b.x-c0.x,b.z-c0.z)).slice(0,+many);
    for(const q of ps){go(q.x+q.r*.8,q.z);go(c0.x,c0.z)} if(!ps.length){go(c0.x+200,c0.z+80);go(c0.x,c0.z)}
    g.addThing({type:'trap',trap:'snare',x:c0.x+40,z:c0.z-26,n:0});g.nav.charts[1]={lines:[],water:{},places:{},marks:[],camp:null,upTo:0,day:3};N.drawOn(g,g.nav.charts[1]);g.give('map',1,0,{chart:1});g.give('charcoal',3);
    g.things=g.things.filter(t=>t.type!=='blaze');g.p.x=c0.x+9;g.p.z=c0.z+4;g.t=14*60;g._cover=null;g.updateEnv(0);},process.env.MANY||5);
  await p.waitForTimeout(1200); await p.keyboard.press('m'); await p.waitForTimeout(900); ok(await p.locator('#panel.map').isVisible(),'M opens it: '+await p.locator('#panel .here').innerText());ok(!/\d/.test(await p.locator('#panel').innerText()),'no numbers on it');
  await p.screenshot({path:`${out}/map-panel.png`,timeout:120000}); const box=await p.evaluate(()=>{const r=document.querySelector('#panel').getBoundingClientRect();return{x:r.x,y:r.y,width:r.width,height:r.height}});  await p.screenshot({path:`${out}/map-close.png`,clip:box});
await p.keyboard.press('m');ok(!await p.locator('#panel').isVisible(),'M closes it');
await done();
