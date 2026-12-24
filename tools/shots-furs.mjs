// Winter clothes on him, piece by piece and in every pose. node tools/shots-furs.mjs [zoom]   Picture: /tmp/furs.jpg
import {page,done,start} from './ui.mjs';import fs from 'fs';
await page.setViewportSize({width:1200,height:900});await start('7');
const out=await page.evaluate(async zoom=>{
  document.querySelectorAll('#hud,#tag').forEach(e=>e.style.visibility='hidden');view.zoomTo=view.zoom=zoom;const W=400,c=document.createElement('canvas');c.width=W*6;c.height=W*5;const x=c.getContext('2d'),src=document.getElementById('view');let n=0;const draw=view.r.render.bind(view.r);view.r.render=()=>{};
  const step=k=>{for(let i=0;i<k;i++){game.update(1/60);view.focus.set(game.p.x,game.world.height(game.p.x,game.p.z)+.75,game.p.z);view.frame(1/60,false)}};
  const cell=t=>{draw(view.scene,view.cam);const r=src.width/1200,s=440*r;x.drawImage(src,(src.width-s)/2,(src.height-s)/2,s,s,(n%6)*W,Math.floor(n/6)*W,W,W);x.fillStyle='#fff';x.font='20px sans-serif';x.fillText(t,(n%6)*W+8,Math.floor(n/6)*W+24);n++};
  window.requestAnimationFrame=()=>0;await new Promise(r=>setTimeout(r,60));const p=game.p;
  find:for(let r=0;r<60;r+=2)for(let a=0;a<6.3;a+=.4){const X=p.x+Math.sin(a)*r,Z=p.z+Math.cos(a)*r;if(![...game.world.near(X,Z,4.5)].some(o=>['spruce','birch','snag','log','rock','sapling','alder','blueberry','fern','grass'].includes(o.kind))&&game.world.bank(X,Z)>6){p.x=X;p.z=Z;break find}}
  const wear=(...ids)=>{game.body.wear=Object.fromEntries(ids.map(id=>[id,{wet:0}]))},say=(t,k=20)=>{step(k);cell(t)},job=pose=>{game.stop(true);game.order({label:'x',time:500,at:null,pose,done(){}})},ALL=['furmitts','hood','vest','liners'];
  p.dir=.8;say('nothing',40);for(const id of ['mitts',...ALL]){wear(id);say(id)}
  wear(...ALL);for(let d=0;d<4;d++){p.dir=.8+d*Math.PI/2;say('all '+d*90)}p.dir=.8;game.put('bag');const pk=game.bag;
  game.body.off.jacket=true;say('jacket off');game.body.off={};game.body.wear.vest.wet=game.body.wear.hood.wet=1;say('vest and hood wet');wear(...ALL);
  p.pace='walk';game.input={x:Math.sin(.8),z:Math.cos(.8)};say('walk',34);say('walk',16);p.pace='run';say('run',40);game.input={x:0,z:0};step(20);p.dir=.8;
  for(const q of ['kneel','chop','saw','reach','crawl'])job(q),say(q,q==='chop'?40:50);game.stop(true);
  game.body.shiver=99;say('shivering',40);game.body.shiver=0;game.give('robe',1);game.setPackDown(p.x+1,p.z);game.give('robe',1);game.sitting=true;p.dir=.8;say('robe, sitting',90);p.dir=3.9;say('from behind',30);game.sitting=false;step(40);
  game.lieDown({type:'ground',x:p.x,z:p.z,rot:.6});say('robe, lying',150);view.turn(2);say('turned',60);
  view.turn(-2);game.pack.push(...[]);game.wearPack();game.lying=null;step(60);game.t=(Math.floor(game.t/1440)+1)*1440+22.6*60;const F=await import('/src/fire.js');const f=game.addThing({type:'fire',x:p.x+1.2,z:p.z+.6,fire:F.newFire()});for(const k of ['tinder','twigs','sticks','sticks'])F.addFuel(f.fire,k,.05);f.fire.pieces.forEach(q=>q.lit=true);p.dir=.8;say('night by the fire',60);game.sitting=true;say('night, robe',90);
  return c.toDataURL('image/jpeg',.9)},+process.argv[2]||9);
fs.writeFileSync('/tmp/furs.jpg',Buffer.from(out.split(',')[1],'base64'));await done();
