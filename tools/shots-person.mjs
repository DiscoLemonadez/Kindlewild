// Film strips of the character: node shots-person.mjs day|night
import {page,done,start} from './ui.mjs';
await page.setViewportSize({width:1200,height:900});await start('7');const part=process.argv[3]||'';const night=process.argv[2]==='night';
const out=await page.evaluate(async([night,part])=>{
  document.querySelectorAll('#hud,#tag').forEach(e=>e.style.visibility='hidden');view.zoomTo=view.zoom=9;const c=document.createElement('canvas'),W=300;c.width=W*8;c.height=W*(night?2:5);const x=c.getContext('2d'),src=document.getElementById('view');let n=0;const draw=view.r.render.bind(view.r);view.r.render=()=>{};
  const step=(k,f)=>{for(let i=0;i<k;i++){f&&f(i);game.update(1/60);view.focus.set(game.p.x,game.world.height(game.p.x,game.p.z)+.6,game.p.z);view.frame(1/60,false)}};
  const cell=t=>{if(part==='1'?n>=15:part==='2'?n<15:false){n++;return}draw(view.scene,view.cam);const r=src.width/1200,s=430*r;x.drawImage(src,(src.width-s)/2,(src.height-s)/2,s,s,(n%8)*W,Math.floor(n/8)*W,W,W);x.fillStyle='#fff';x.font='18px sans-serif';x.fillText(t,(n%8)*W+6,Math.floor(n/8)*W+20);n++};
  window.requestAnimationFrame=()=>0;await new Promise(r=>setTimeout(r,60));
  const open=()=>{const p=game.p;for(let r=0;r<60;r+=2)for(let a=0;a<6.3;a+=.4){const X=p.x+Math.sin(a)*r,Z=p.z+Math.cos(a)*r;if(![...game.world.near(X,Z,4.5)].some(o=>['spruce','birch','snag','log','rock','sapling'].includes(o.kind))&&game.world.bank(X,Z)>6){p.x=X;p.z=Z;return}}};open();
  const say=(t,k=2)=>{step(k);cell(t)},job=pose=>{game.stop(true);game.order({label:'x',time:500,at:null,pose,done(){}})};
  if(night){game.t=22.6*60;game.addThing({type:'fire',x:game.p.x+1.3,z:game.p.z+.4,fire:{pieces:[],coals:0,heat:0,wind:0,stones:0,stoneHeat:0}});const f=game.things.at(-1);const F=await import('/src/fire.js');f.fire=F.newFire();for(const k of ['tinder','twigs','sticks','sticks'])F.addFuel(f.fire,k,.05);f.fire.pieces.forEach(p=>p.lit=true);game.put('bag');}
  step(30);
  if(!night){
    for(let d=0;d<4;d++){game.p.dir=d*Math.PI/2;say('stand '+d*90,12)}
    game.put('bag');game.tidy();say('with bedroll',6);game.body.off.jacket=true;say('jacket off',4);game.body.off.sweater=true;say('sweater off',4);game.body.off={};game.p.dir=.6;say('back on',4);
    for(const pace of ['walk','run']){game.p.pace=pace;for(let i=0;i<8;i++){step(i?6:30,()=>game.input={x:Math.sin(.9),z:Math.cos(.9)});cell(pace+i)}}
    game.input={x:0,z:0};step(20);
    for(const p of ['chop','chop','saw','kneel','reach','look'])job(p),say(p,p==='chop'?40:50);game.stop(true);game.put('split');game.put('split');game.tidy();say('arms full',30);game.setPackDown(game.p.x+.8,game.p.z+.3);say('pack down',20);
    game.wearPack();game.pack=game.pack.filter(s=>s.in!=='arms');game.sitting=true;for(let i=0;i<4;i++){step(i?6:2);cell('sit down'+i)}game.sitting=false;say('stand up',5);say('up',25);game.lieDown({type:'ground',x:game.p.x,z:game.p.z,rot:.6});say('lie',60);view.turn(1);step(60);cell('turned view');
  } else {game.p.dir=1.3;say('night by fire',60);game.sitting=true;say('sit',60);game.sitting=false;game.body.shiver=99;step(30);cell('stand');game.p.x-=6;say('6 m off',120);game.lampOn=true;say('lamp',40);game.setPackDown(game.p.x+.8,game.p.z);say('pack down',20);game.p.x-=5;say('away from it',60);game.t=20.7*60;say('dusk',60)}
  const j=c.toDataURL('image/jpeg',.88);return j},[night,part]);
(await import('fs')).writeFileSync(`/tmp/film-${night?'night':'day'}${part}.jpg`,Buffer.from(out.split(',')[1],'base64'));await done();
