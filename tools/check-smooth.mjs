// Looks for jumps: holds the view still, changes one thing slowly, and measures how much the picture changes at each step.
// An even change is smooth. A step far above its neighbours is a pop.
import {page,base,done} from './shot.mjs';
const which=process.argv[2];
await page.setViewportSize({width:480,height:270});
await page.goto(base+'/test.html?seed=3');await page.waitForFunction('window.ready',null,{timeout:60000});
const run=(name,setup,step,n)=>page.evaluate(async([name,setup,step,n])=>{
  const c=document.createElement('canvas');c.width=480;c.height=270;const x=c.getContext('2d',{willReadFrequently:true}),grab=()=>{v.frame(0);x.drawImage(v.r.domElement,0,0,480,270);return x.getImageData(0,0,480,270).data};
  v.person.group.visible=false;(new Function(setup))();v.frame(5);v.frame(5);v.frame(0.001);let a=grab(),out=[];
  for(let i=0;i<n;i++){(new Function('i',step))(i);const b=grab();let s=0;for(let k=0;k<b.length;k+=4)s+=Math.abs(a[k+1]-b[k+1]);out.push(+(s/(b.length/4)).toFixed(2));a=new Uint8ClampedArray(b)}
  const m=[...out].sort((p,q)=>p-q)[n>>1];return `${name}: middle ${m}, biggest ${Math.max(...out)} | ${out.join(' ')}`},[name,setup,step,n]);
const day="g.weather.at=()=>({...g.env.weather,cloud:.1,rain:0,wind:3});";
if(which==='sun')console.log(await run('sun crossing',day+'g.t=19*60;g.updateEnv(0)','g.t+=.8;g.updateEnv(0);v.frame(.05)',16));
if(which==='night')console.log(await run('sunset to moonrise',day+'g.weather.moon=()=>({light:1,alt:.7,az:.6});g.t=22.2*60;g.updateEnv(0)','g.t+=4;g.updateEnv(0);v.frame(.8)',24));
if(which==='zoom')console.log(await run('tree models changing',day+'g.t=14*60;g.updateEnv(0);v.reachOut=()=>37;v.zoom=v.zoomTo=37','v.farWanted=1;v.frame(.05)',18));
if(which==='walk')console.log(await run('walking',day+'g.t=20*60;g.updateEnv(0)','g.p.x+=.12;v.frame(.05)',18));
const year="v.seasons=(s=>function(dt){s.call(this,99)})(v.seasons);";
if(which==='snow')console.log(await run('snow deepening',day+year+'g.t=14*60;g.updateEnv(0);Object.assign(g.season,{leaves:0,bloom:0})','g.season.snow+=.008;v.frame(.8)',24));
if(which==='leaves')console.log(await run('leaves falling',day+year+'g.t=14*60;g.updateEnv(0)','g.season.leaves=g.season.bloom=1-(i+1)/24;v.frame(.8)',24));
if(which==='turn'){console.log(await run('turning',day+'g.t=20*60;g.updateEnv(0)','if(!i)v.turn(1);v.frame(.033)',30));console.log(await run('turned a steady degree at a time',day+'g.t=20*60;g.updateEnv(0)','v.face(v.yaw+.0175);v.frame(.033)',24));}
await done();
