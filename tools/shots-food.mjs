// Racks, hung food, caches, nets, lines and weirs, close up: node tools/shots-food.mjs <out folder> [set ...]. Sets: land gear water lines weir
import {page,base,done} from './shot.mjs'; import fs from 'fs';
const out=process.argv[2]||'/tmp/food',want=process.argv.slice(3);fs.mkdirSync(out,{recursive:true});
await page.goto(base+'/test.html?seed=7');await page.waitForFunction('window.ready',null,{timeout:60000});
await page.evaluate(async()=>{
  const T=await import('./src/traps.js'),real=g.weather.at.bind(g.weather);g.weather.at=t=>({...real(t),cloud:.2,rain:0,wind:2.5});g.t=14*60;const w=g.world,S={x:g.p.x,z:g.p.z};let put=[];
  const raw=(id,n,dry)=>({id,n,wet:.1,dry,age:.1});
  window.show=(set)=>{put.forEach(t=>g.removeThing(t));put=[];const add=o=>{put.push(g.addThing(o));return put.at(-1)};
    if(set==='land'||set==='gear'){let best,most=-1;for(let r=0;r<70;r+=2)for(let a=0;a<6.3;a+=.3){const x=S.x+Math.sin(a)*r,z=S.z+Math.cos(a)*r,b=w.bank(x,z),o=w.open(x,z);if(b>8&&b<24&&o>most){most=o;best=[x,z]}}const [X,Z]=best,r=v.back,k=Math.hypot(r.x,r.z),P=(a,b)=>({x:X+r.z/k*a-r.x/k*b,z:Z-r.x/k*a-r.z/k*b});g.p.x=X;g.p.z=Z;
      if(set==='gear'){['gillnet','netting','netbag','dipnet','seine','hooks','wire','rope','salt','candle','whetstone','sewing','spade','trailmix','tallow','grubs','drymeat','dryfish'].forEach((id,i)=>add({type:'pile',...P((i%6-2.5)*1.1,.9+Math.floor(i/6)*1.15),items:[{id,n:3,wet:.1}]}));return 8.5}
      add({type:'rack',...P(-1.9,1.2),rot:.3,items:[raw('meat',5,.1),raw('fillet',4,.3)]});add({type:'rack',...P(.4,1.4),rot:.3,cover:'netting',items:[{id:'drymeat',n:9,wet:0},{id:'dryfish',n:9,wet:0}]});add({type:'rack',...P(2.7,1.4),rot:.3,cover:'poncho',items:[raw('meat',6,.5)]});add({type:'store',kind:'pit',...P(-1.4,3.4),items:[]});add({type:'trap',trap:'wiresnare',...P(.6,3.2)});add({type:'trap',trap:'mesh',...P(1.8,3.4)});return 11}
    if(set==='hoist'){const o=[...w.near(S.x,S.z,60)].filter(o=>o.kind==='birch'&&w.open(o.x,o.z)>.3).sort((a,b)=>w.open(b.x,b.z)-w.open(a.x,a.z)),r=v.back,k=Math.hypot(r.x,r.z);g.p.x=o[0].x+1.5;g.p.z=o[0].z+2.5;for(const [i,q] of [0,1].entries()){const a=Math.atan2(r.x,r.z)+(i?1.3:-.9),t=o[0];add({type:'store',kind:'hoist',tree:t.id,x:t.x+Math.sin(a)*1.05,z:t.z+Math.cos(a)*1.05,rot:a,rope:i?null:{used:0},bag:i,items:[{id:'meat',n:i?3:14,wet:0}]})}return 10}
    // the water: the best pool and the narrowest run near the start
    let spot,most=-1;for(let z=S.z-90;z<S.z+90;z+=1.5)for(const k of [-1,0,1]){const x=w.riverCentre(Math.round(S.x/420)+k,z);if(Math.abs(x-S.x)>200)continue;let b=0,X=x;for(let d=-4;d<=4;d+=.4)if(w.bank(x+d,z)<b){b=w.bank(x+d,z);X=x+d}if(b>-.5)continue;const q=T.water(g,X,z),s=set==='water'?q.pool:3-q.width;if(s>most){most=s;spot={x:X,z,q}}}
    const mk=(trap,dz,more={})=>{const z=spot.z+dz;let X=spot.x,b=9;for(let d=-4;d<=4;d+=.3){const q=w.bank(spot.x+d,z);if(q<b){b=q;X=spot.x+d}}const e=[];T.trapEntries({...g,has:()=>1,count:()=>99,p:g.p,world:w,season:g.season,body:g.body,env:g.env,stats:{},thingsNear:()=>[],stack:()=>({id:'hooks'}),goods:()=>[],edge:()=>2,take(){},say(){},mull(){},gain(){},emit(){},addThing:t=>e.push(t),give(){}},(...a)=>{const m=a.at(-1);if(m.key===trap)a[5]()},{x:X,z},true);const t={...e[0],n:0,...more};return add(t)};
    g.p.x=spot.x+4.5;g.p.z=spot.z+1.5;
    if(set==='water'){mk('gillnet',0,{n:1});mk('net',-4,{weed:.7,wear:.5});mk('line',2.4)}else{mk('weir',0,{work:4,n:2});mk('basket',3.2);const wr=put.at(-2);if(set==='weir'){for(const o of [...w.near(wr.x,wr.z,9)])if(/spruce|sapling|birch|snag|willow/.test(o.kind))w.change(o,{gone:true});g.p.x=wr.x-Math.sin(wr.rot)*.95-v.back.x*1.9;g.p.z=wr.z-Math.cos(wr.rot)*.95-v.back.z*1.9;return 4.2}const t=mk('line',-3);t.type='store';t.kind='stream';t.items=[raw('fillet',3,0)];g.touch(t)}return 11;};
});
for(const n of ['land','gear','hoist','water','lines','weir']){if(want.length&&!want.includes(n))continue;
  await page.evaluate(n=>{const z=show(n);g._cover=null;g.updateEnv(0);v.focus.y=-99;v.tiles.forEach(t=>v.dropTile(t));v.tiles.clear();v.zoom=v.zoomTo=z;v.look=null;v.lookAt=-1e9;step(7,.12)},n);
  await page.screenshot({path:`${out}/${n}.jpg`,type:'jpeg',quality:92,timeout:120000});}
await done();
