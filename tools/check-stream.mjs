// Walks across new land and times the work each frame does to grow it. Also draws a run begun on the older land.
import {page,base,done,snap} from './shot.mjs';
await page.setViewportSize({width:480,height:270});await page.goto(base+'/test.html?seed=7');await page.waitForFunction('window.ready',null,{timeout:60000});
console.log(await page.evaluate(()=>{const s=[],f=[];const S=v.stream.bind(v),F=v.fill.bind(v);v.stream=x=>{const t=performance.now();S(x);s.push(performance.now()-t)};v.fill=()=>{const t=performance.now();F();f.push(performance.now()-t)};
  v.r.render=()=>{};step(2,.05);s.length=f.length=0;for(let i=0;i<1500;i++){g.p.x+=.07;v.frame(.05)}
  const show=a=>{a.sort((p,q)=>p-q);return `middle ${a[a.length>>1].toFixed(1)} ms, 99 in 100 under ${a[a.length*.99|0].toFixed(1)} ms, worst ${a[a.length-1].toFixed(1)} ms (${a.length})`};
  return 'growing land: '+show(s)+'\nchoosing what to draw: '+show(f)+'\ntiles without plants on screen edge: '+[...v.tiles.values()].filter(t=>!t.cover).length}));
await page.setViewportSize({width:960,height:540});await page.goto(base+'/test.html?seed=7');await page.waitForFunction('window.ready',null,{timeout:60000});
await page.evaluate(async()=>{const {Game}=await import('./src/game.js');const s=g.serialize();s.land=2;window.g=new Game({save:s});let b;for(let r=0;r<200&&!b;r+=2)for(let a=0;a<6.3;a+=.1){const x=g.p.x+Math.sin(a)*r,z=g.p.z+Math.cos(a)*r;if(Math.abs(g.world.bank(x,z)-2)<.6){b=[x,z];break}}if(b){g.p.x=b[0];g.p.z=b[1]}g.t=15*60;g._cover=null;g.updateEnv(0);v.setGame(g);v.zoom=v.zoomTo=25;v.look=null;v.stream(true);step(6,.15)});await snap('old2');
await done();
