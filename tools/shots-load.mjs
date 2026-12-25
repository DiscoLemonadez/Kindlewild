// How he carries it: light, medium, heavy and crushing, walking and standing. node tools/shots-load.mjs   Picture: /tmp/load.jpg
import {page,done,start} from './ui.mjs'; import fs from 'fs';
await page.addInitScript(()=>localStorage.setItem('boreal-prefs-v1',JSON.stringify({sound:0,quality:'high'})));await page.setViewportSize({width:1200,height:900});await start('7');
const out=await page.evaluate(async()=>{
  document.querySelectorAll('#hud,#tag').forEach(e=>e.style.visibility='hidden');view.zoomTo=view.zoom=8;const W=600,c=document.createElement('canvas');c.width=W*4;c.height=W*2;const x=c.getContext('2d'),src=document.getElementById('view'),draw=view.r.render.bind(view.r);view.r.render=()=>{};window.requestAnimationFrame=()=>0;await new Promise(r=>setTimeout(r,60));
  const p=game.p;find:for(let r=0;r<60;r+=2)for(let a=0;a<6.3;a+=.4){const X=p.x+Math.sin(a)*r,Z=p.z+Math.cos(a)*r;if(![...game.world.near(X,Z,5)].some(o=>['spruce','birch','snag','log','rock','sapling'].includes(o.kind))&&game.world.bank(X,Z)>6){p.x=X;p.z=Z;break find}}
  const step=k=>{for(let i=0;i<k;i++){game.update(1/60);view.focus.set(p.x,game.world.height(p.x,p.z)+.6,p.z);view.frame(1/60,false)}},home=[p.x,p.z],said=[];
  for(const [i,[name,lb]] of [['Light',25],['Medium load',55],['Heavy load',85],['CRUSHING WEIGHT',130]].entries())for(const row of [0,1]){
    game.pack=game.pack.filter(s=>s.id!=='pemmican');const s={id:'pemmican',n:1,wet:0,in:'bag',x:0,y:0,turn:false};game.pack.push(s);s.n=Math.max(1,(lb-game.load())/.125);[p.x,p.z]=home;game.said={};
    p.dir=Math.PI/4;game.input=row?{x:0,z:0}:{x:.7,z:-.7};step(row?40:52);if(!row)said.push(name+' '+game.moving.toFixed(2)+' m/s: '+game.log.at(-1).text);
    draw(view.scene,view.cam);const k=src.width/1200,q=300*k;x.drawImage(src,(src.width-q)/2,(src.height-q)/2,q,q,i*W,row*W,W,W);x.fillStyle='#fff';x.font='22px sans-serif';x.fillText(name,i*W+10,row*W+28);}
  return [c.toDataURL('image/jpeg',.9),said]});
fs.writeFileSync('/tmp/load.jpg',Buffer.from(out[0].split(',')[1],'base64'));console.log(out[1].join('\n'));await done();
