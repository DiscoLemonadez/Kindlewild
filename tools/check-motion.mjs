// Does the character move smoothly? Follows his joints frame by frame, with and without the step that plants his feet.
import {page,done,start} from './ui.mjs';
await start('7');
console.log(await page.evaluate(async()=>{
  const p=view.person,V=view.person.group.position.constructor,out=[];window.requestAnimationFrame=()=>0;await new Promise(r=>setTimeout(r,60));
  let steep=[0,0,0];for(let x=-90;x<90;x+=3)for(let z=-90;z<90;z+=3){const X=game.p.x+x,Z=game.p.z+z,s=game.world.slope(X,Z);if(s>steep[0]&&s<.45&&game.world.bank(X,Z)>4)steep=[s,X,Z]}
  const flat={x:game.p.x,z:game.p.z},plant=p.plant;
  const film=(name,at,n,drive,on)=>{p.plant=on?plant:()=>{p.feet[0].rotation.x=p.feet[1].rotation.x=0};game.stop(true);game.sitting=game.lying=false;game.input={x:0,z:0};game.p.x=at.x;game.p.z=at.z;game.p.dir=1;p.pose={};p.phase=0;
    for(let i=0;i<30;i++){game.update(1/60);p.update(game,game.world.height(game.p.x,game.p.z),1/60)}
    const old={},vel={};let jerk=0,who='',move=0,sunk=9;for(let i=0;i<n;i++){drive(i);game.update(1/60);const y=game.world.height(game.p.x,game.p.z);p.update(game,y,1/60);p.group.updateMatrixWorld(true);
      for(const [k,o] of [['foot L',p.feet[0]],['foot R',p.feet[1]],['knee L',p.legL[1]],['knee R',p.legR[1]],['hips',p.legL[0].parent],['head',p.head]]){const v=o.getWorldPosition(new V()).sub(p.group.position);if(k.startsWith('foot')){const w=o.localToWorld(new V(0,-.09,0));sunk=Math.min(sunk,w.y-game.world.height(w.x,w.z))}
        if(old[k]){const d=v.clone().sub(old[k]);move=Math.max(move,d.length());if(vel[k]&&i>4){const j=d.clone().sub(vel[k]).length();if(j>jerk){jerk=j;who=k+' @'+i}}vel[k]=d}old[k]=v}}
    out.push(`${name.padEnd(16)} ${on?'planted':'plain  '} most in a frame ${(move*100).toFixed(1)} cm, sharpest change ${(jerk*100).toFixed(1)} cm (${who}), lowest sole ${(sunk*100).toFixed(0)} cm`)};
  const go=(pace,a)=>()=>{game.p.pace=pace;game.input={x:Math.sin(a),z:Math.cos(a)}},S={x:steep[1],z:steep[2]},job=pose=>i=>{if(!i)game.order({label:'x',time:900,at:null,pose,done(){}})};
  for(const on of [false,true]){film('walk',flat,120,go('walk',1),on);film('run',flat,120,go('run',1),on);film('walk on a slope',S,120,go('walk',1),on);film('run on a slope',S,120,go('run',2.5),on);
    film('sit and stand',flat,120,i=>game.sitting=i<60,on);film('sit on a slope',S,120,i=>game.sitting=i<60,on);film('kneel',S,120,job('kneel'),on);film('saw',S,120,job('saw'),on);film('chop',flat,150,job('chop'),on);film('lie, get up',flat,140,i=>{if(i===5)game.lieDown({type:'ground',x:game.p.x,z:game.p.z,rot:1});if(i===80)game.getUp()},on)}
  return `slope ${steep[0].toFixed(2)}\n`+out.join('\n')}));
await done();
