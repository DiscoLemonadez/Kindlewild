// One of the five from every side, in every layer and pose. WHO=forager node tools/shots-people.mjs [zoom]   Picture: /tmp/person-forager.jpg
import {page,done,start} from './ui.mjs';import fs from 'fs';
await page.setViewportSize({width:1200,height:900});await start('7');
const out=await page.evaluate(async zoom=>{
  document.querySelectorAll('#hud,#tag').forEach(e=>e.style.visibility='hidden');view.zoomTo=view.zoom=zoom;const W=400,c=document.createElement('canvas');c.width=W*6;c.height=W*5;const x=c.getContext('2d'),src=document.getElementById('view');let n=0;const draw=view.r.render.bind(view.r);view.r.render=()=>{};
  const step=k=>{for(let i=0;i<k;i++){game.update(1/60);view.focus.set(game.p.x,game.world.height(game.p.x,game.p.z)+.75,game.p.z);view.frame(1/60,false)}};
  const cell=t=>{draw(view.scene,view.cam);const r=src.width/1200,s=440*r;x.drawImage(src,(src.width-s)/2,(src.height-s)/2,s,s,(n%6)*W,Math.floor(n/6)*W,W,W);x.fillStyle='#fff';x.font='20px sans-serif';x.fillText(t,(n%6)*W+8,Math.floor(n/6)*W+24);n++};
  window.requestAnimationFrame=()=>0;await new Promise(r=>setTimeout(r,60));const p=game.p;
  find:for(let r=0;r<60;r+=2)for(let a=0;a<6.3;a+=.4){const X=p.x+Math.sin(a)*r,Z=p.z+Math.cos(a)*r;if(![...game.world.near(X,Z,4.5)].some(o=>['spruce','birch','snag','log','rock','sapling','alder','blueberry','fern','grass'].includes(o.kind))&&game.world.bank(X,Z)>6){p.x=X;p.z=Z;break find}}
  const wear=(...ids)=>{game.body.wear=Object.fromEntries(ids.map(id=>[id,{wet:0}]))},say=(t,k=20)=>{step(k);cell(t)},job=pose=>{game.stop(true);game.order({label:'x',time:500,at:null,pose,done(){}})},ALL=['furmitts','hood','vest','liners'];
  const ON=['parka','mitts'];p.dir=.8;wear();
  for(let d=0;d<6;d++){p.dir=.8+d*Math.PI/3;say('side '+d*60,30)}p.dir=.8;const o=game.body.off;
  for(const [n,l] of [['sweater',['jacket']],['shirt',['jacket','sweater']],['underwear',['jacket','sweater','shirt']],['barefoot',['jacket','sweater','shirt','boots']]]){for(const k of l)o[k]=true;say(n,16);p.dir=3.9;say(n+' back',24);p.dir=.8}for(const k in o)delete o[k];
  wear(...ON);say('parka',30);p.dir=3.9;say('parka back',30);p.dir=.8;wear('hood','vest','furmitts','liners');say('hood, vest',30);p.dir=2.4;say('hood side',30);p.dir=.8;wear();
  p.pace='walk';game.input={x:Math.sin(.8),z:Math.cos(.8)};say('walk',34);p.pace='run';say('run',40);game.input={x:0,z:0};step(20);p.dir=.8;
  for(const q of ['kneel','chop','saw','reach'])job(q),say(q,q==='chop'?40:50);game.stop(true);
  game.body.shiver=99;say('shivering',40);game.body.shiver=0;
  game.setPackDown(p.x+1,p.z);game.sitting=true;p.dir=.8;say('sitting',90);p.dir=2.4;say('sitting, side',30);p.dir=3.9;say('no pack, back',30);game.sitting=false;step(40);
  game.lieDown({type:'ground',x:p.x,z:p.z,rot:.6});say('lying',150);
  return c.toDataURL('image/jpeg',.9)},+process.argv[2]||9);
fs.writeFileSync(`/tmp/person-${process.env.WHO||'builder'}.jpg`,Buffer.from(out.split(',')[1],'base64'));await done();
