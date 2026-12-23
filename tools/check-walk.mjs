// Sends the character to a hundred trees, bushes and spots on wild land and counts the ones they cannot reach.
import {Game} from '../src/game.js';
for(const seed of process.argv.slice(2).map(Number)){
  const g=new Game({seed,kit:['axe']});let stuck=0,far=0,n=0,worst=0;const lost=[],home={x:g.p.x,z:g.p.z};let r=seed;const rnd=()=>(r=(r*16807)%2147483647)/2147483647;
  const all=[...g.world.near(home.x,home.z,45)].filter(o=>g.world.bank(o.x,o.z)>1);
  for(let i=0;i<100;i++){const o=all[Math.floor(rnd()*all.length)],d=Math.hypot(o.x-g.p.x,o.z-g.p.z);let ok=false;g.body.breath=100;g.body.tired=0;g.body.thirst=0;g.body.quick=1500;g.body.core=37;
    g.order({label:'x',time:0,at:{x:o.x,z:o.z},reach:1.2,done(){ok=true}});let k=0;while((g.current||g.queue.length)&&k++<6000)g.update(.05);n++;if(!ok){stuck++;lost.push(o.kind)}else worst=Math.max(worst,k*.05*g.speedNow().speed/(d+3))}
  console.log(`seed ${seed}: ${stuck} of ${n} not reached ${lost}, longest detour ${worst.toFixed(1)} times the straight line`);
}
