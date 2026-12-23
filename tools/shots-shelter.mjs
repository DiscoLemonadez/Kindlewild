// Pictures of hanging roofs with the character beneath them. node tools/shots-shelter.mjs [day|bare|pegged|half|full|rain|fire|post|behind ...]
import {page,base,done,snap} from './shot.mjs';
const all={
  bare:{type:'tarp',side:0,away:3.2,t:15},
  day:{type:'tarp',side:0,t:15},
  pegged:{type:'tarp',side:1,t:16,v:.45},
  peggedfar:{type:'tarp',side:-1,t:16,away:3.4,yaw:3.93},
  frame:{type:'leanto',side:1,thatch:0,ribs:1,away:2.6,t:15},
  half:{type:'leanto',side:1,thatch:4,away:-2.8,t:15},
  full:{type:'leanto',side:1,thatch:8,away:-3,t:14},
  open:{type:'leanto',side:-1,thatch:8,away:-3,t:14,yaw:3.93},
  fullin:{type:'leanto',side:1,thatch:8,v:.4,t:14,yaw:-.785},
  rain:{type:'tarp',side:0,t:17,rain:1.2,yaw:-.785},
  fire:{type:'leanto',side:1,thatch:8,v:.35,t:23.4,fire:1},
  post:{type:'tarp',side:0,posts:1,away:3,t:18},
  hut:{hut:1,t:15},
};
const want=process.argv.slice(2).length?process.argv.slice(2):Object.keys(all);
await page.setViewportSize({width:960,height:540});
await page.goto(base+'/test.html?seed=7');await page.waitForFunction('window.ready',null,{timeout:60000});
await page.evaluate(async()=>{window.S=await import('./src/shelter.js');window.home={...g.p}});
for(const name of want){
  console.log(name,await page.evaluate(o=>{
    for(const t of [...g.things])g.removeThing(t); g.lying=false;g.inside=null;
    const d=g.weather.day(0);Object.assign(d,{cloudy:o.rain?1:.1,spells:o.rain?[{from:o.t-3,hours:9,rate:o.rain}]:[]});g.weather.day(1).spells=[];g.t=o.t*60;
    let t;
    if(o.hut){t=g.addThing({type:'hut',x:home.x,z:home.z,rot:.9,ribs:3,lattice:2,debris:8,debrisWet:0,bed:3,bedWet:0,door:1});}
    else{
      let a,b;
      if(o.posts){[a,b]=[-2,2].map(k=>S.anchorOf(g.addThing({type:'post',x:home.x+k,z:home.z+k*.3})))}
      else{const A=S.anchorsNear(g,home.x,home.z,40);let best=1e9;for(const p of A)for(const q of A)if(p.id<q.id&&!S.whyNot(g,o.type,p,q)){const T=S.between(o.type,p,q);if(S.blockedBy(g,T,-1.6,1.6))continue;const s=Math.hypot(T.x-home.x,T.z-home.z)+Math.abs(T.span-3.4)*6;if(s<best){best=s;a=p;b=q}}}
      if(!a)return 'no pair';
      t=g.addThing({...S.between(o.type,a,b),side:o.side,bed:3,bedWet:0,ribs:o.ribs??2,thatch:o.thatch||0,thatchWet:0});
    }
    const at=S.bedSpot(t);
    if(o.hut){g.inside=t;g.lying=true;g.p.x=t.x;g.p.z=t.z;g.p.dir=t.rot}
    else{const V=S.across(t),k=o.away||(o.v||0)*(o.side||1);g.p.x=t.x+V.x*k;g.p.z=t.z+V.z*k;g.p.dir=t.rot+1.2;
      if(o.fire){g.addThing({type:'fire',x:t.x-V.x*1.7*o.side,z:t.z-V.z*1.7*o.side,fire:{pieces:[{cls:'split',wet:.1,left:.7,lit:true,warm:0},{cls:'split',wet:.1,left:.7,lit:true,warm:0},{cls:'sticks',wet:.1,left:.7,lit:true,warm:0}],coals:3,heat:10,smoke:.4,wind:0,stones:0,stoneHeat:0,everLit:true}})}}
    v.face(o.yaw??Math.PI/4);
    g._cover=null;g.updateEnv(0);v.zoom=v.zoomTo=15;v.focus.y=-99;v.look=null;v.tiles.forEach(q=>v.dropTile(q));v.tiles.clear();
    step(12,.15);
    return [t.type,t.span?.toFixed(2),'head',g.env.roof.head.toFixed(2),t.a&&t.a.kind,t.b&&t.b.kind,'calls',v.r.info.render.calls].join(' ')},all[name]));
  await snap('s_'+name);
}
await done();
