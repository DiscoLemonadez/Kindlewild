// The evening crafts, on the ground, in his hands and as carvings: node tools/shots-evening.mjs <out folder>
import {page,base,done} from './shot.mjs'; import fs from 'fs';
const out=process.argv[2]||'/tmp/evening',want=process.argv.slice(3);fs.mkdirSync(out,{recursive:true});
await page.goto(base+'/test.html?seed=7');await page.waitForFunction('window.ready',null,{timeout:60000});
await page.evaluate(()=>{
  const w=g.world;let best=[g.p.x,g.p.z],most=-1;for(let r=0;r<70;r+=2)for(let a=0;a<6.3;a+=.3){const x=g.p.x+Math.sin(a)*r,z=g.p.z+Math.cos(a)*r,b=w.bank(x,z),o=w.open(x,z);if(b>8&&b<20&&o>most){most=o;best=[x,z]}}
  const real=g.weather.at.bind(g.weather);g.weather.at=t=>({...real(t),cloud:.2,rain:0,wind:2});g.beasts.list.length=0;
  const [X,Z]=best,b=v.back,k=Math.hypot(b.x,b.z),ax=b.z/k,az=-b.x/k,cx=b.x/k,cz=b.z/k;window.at=(a,c)=>({x:X+ax*a+cx*c,z:Z+az*a+cz*c});
  for(const o of [...w.near(X,Z,7)])if(!o.gone&&o.kind!=='rock')w.change(o,{gone:true});
  let put=[];const face=Math.atan2(cx,cz);
  const L=(cls,left)=>({cls,wet:.1,left,lit:true,warm:0}),fire=(a,c)=>({type:'fire',...at(a,c),fire:{pieces:[L('twigs',.6),L('sticks',.7),L('split',.7),L('split',.7)],coals:3,heat:9,smoke:1.4,wind:0,ring:1,banked:false,stones:0,stoneHeat:0,everLit:true}});
  window.scene=(what,h,zoom,act)=>{put.forEach(t=>g.removeThing(t));put=[];g.stop(true);g.t=h*60;const add=o=>put.push(g.addThing(o,true));const row=(n,i,wide,c=0)=>at((i-(n-1)/2)*wide,c);
    const me=at(0,act||what==='camp'?0:-2.1);g.p.x=me.x;g.p.z=me.z;g.p.dir=face;
    if(what==='small'){const S=[['withes',4],['weave',1,{work:0,q:.6}],['weave',1,{work:2,q:.6}],['basket',1,{q:.25,stuff:[]}],['basket',1,{q:.9,stuff:[{id:'berries',n:9,wet:0}]}],['spoon'],['bowl'],['whistle'],['tally',1,{marks:23}],['gblank',1,{work:1}],['gbody'],['gtop'],['gneck'],['gstrings'],['guitar',1,{q:.8,tune:1}]];S.forEach(([id,n=1,x],i)=>add({type:'pile',...row(5,i%5,1.15,-2+Math.floor(i/5)*1.1),items:[{id,n,wet:.1,...x}]}))}
    if(what==='stages')[0,1,2,3,4,4].forEach((work,i)=>add({type:'carving',...row(6,i,1.05,-1.4),rot:face,subj:'moose',work,q:i===5?.2:.8,wet:.2,split:i===5}));
    if(what==='all')['moose','hare','squirrel','grouse','jay','fox','marten','wolverine','fish'].forEach((subj,i)=>add({type:'carving',...row(5,i%5,1.15,Math.floor(i/5)*1.7-1.6),rot:face+(i%2?.3:-.3),subj,work:4,q:.8,wet:.2}));
    if(what==='seat')add({type:'stump',seat:true,kind:'snag',...at(0,0),scale:1.15});if(act||what==='camp'){add(fire(1.5,.5));add({type:'carving',...at(-1.9,-.4),rot:face+.5,subj:'fox',work:4,q:.8,wet:.2});add({type:'wicker',...at(-1.1,.75),q:.8,rot:1,items:[{id:'berries',n:12,wet:0}]});
      if(act){g.pack=g.pack.filter(s=>!['guitar','weave','gblank','spoon'].includes(s.id));g.give(act,1,.1,{q:.7,work:2,tune:1,was:.1});g.updateEnv(0);g.current={label:'x',phase:'work',time:9999,met:1.5,pose:act==='guitar'?'strum':'craft',prop:act,at:null,spent:0,done(){}}}else g.sitting=true}
    g.updateEnv(0);v.zoom=v.zoomTo=zoom;v.look=null;v.lookAt=-1e9;v.focus.y=-99;step(14,.12)};
});
const ALL={seat:['seat',14,3.6,'guitar'],small:['small',14,5.6],stages:['stages',14,6.4],all:['all',14,6.4],weave:['x',21.8,3.6,'weave'],guitar:['x',24,3.6,'guitar'],hollow:['x',22.3,3.6,'gblank'],day:['x',14,3.6,'guitar'],camp:['camp',24.2,10]};
for(const n in ALL){if(want.length&&!want.includes(n))continue;await page.evaluate(a=>scene(...a),ALL[n]);await page.screenshot({path:`${out}/${n}.jpg`,type:'jpeg',quality:90,timeout:120000});}
await done();
