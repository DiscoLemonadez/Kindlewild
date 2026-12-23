// The same place from four sides, at midday and with a low sun, with the mouse ring and the pointers.
import {page,base,done,snap} from './shot.mjs';
await page.goto(base+'/test.html?seed=7');await page.waitForFunction('window.ready',null,{timeout:60000});
const low=process.argv[2]==='low';
await page.evaluate(low=>{g.weather.at=()=>({...g.env.weather,cloud:.1,rain:0,wind:3});g.t=(low?20.8:14)*60;g.updateEnv(0);v.zoom=v.zoomTo=low?34:25;v.cursor={x:g.p.x+2,z:g.p.z+1,y:g.world.height(g.p.x+2,g.p.z+1)};step(12,.1)},low);
for(let i=0;i<4;i++){await snap(`turn-${low?'low':'day'}-${i}`);await page.evaluate(()=>{v.turn(1);v.turn(1);step(20,.06)});}
console.log(await page.evaluate(async()=>{ // round trip: a point put on screen comes back, from every side
  const out=[];for(let i=0;i<8;i++){v.face(i*Math.PI/4);const a=[g.p.x+3,g.p.z-2],y=g.world.height(...a),s=v.toScreen(a[0],y,a[1]),b=v.ground(s.x,s.y);out.push(Math.hypot(a[0]-b.x,a[1]-b.z).toFixed(3))}
  const {cursors}=await import('/src/cursor.js'),c=cursors();document.body.innerHTML='';document.body.style.background='linear-gradient(90deg,#142015 33%,#eef2f5 33% 66%,#c8641e 66%)';
  for(let j=0;j<3;j++){const r=document.createElement('div');r.style.cssText='position:absolute;top:60px;left:'+(j*33.3+3)+'%';for(const k in c){const m=new Image();m.src=[...c[k].matchAll(/url\("([^"]+)"/g)].pop()[1];m.width=80;r.append(m)}document.body.append(r)}
  return 'round trip '+out.join(' ')+' | '+c.act.slice(0,30)}));
if(!low)await snap('turn-cursors');await done();
