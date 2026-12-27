// What a job brought in, as the player sees it: node tools/ui-counts.mjs. Peels a birch, cuts a young spruce, fells a tree. Pictures in /tmp/uc-*.jpg.
import {page,done,snap,start,act} from './ui.mjs';
await start('7');await page.setViewportSize({width:1280,height:720});let bad=0;
const to=async(kind,ok)=>page.evaluate(async([kind,ok])=>{for(const d of [0,1])game.weather.day(d).spells=[];const Y=await import('/src/yields.js'),W=await import('/src/world.js'),test=new Function('o','Y','W','return '+ok);
 const o=[...game.world.near(game.p.x,game.p.z,120)].filter(o=>o.kind===kind&&test(o,Y,W)).sort((a,b)=>Math.hypot(a.x-game.p.x,a.z-game.p.z)-Math.hypot(b.x-game.p.x,b.z-game.p.z))[0];if(!o)return null;
 game.p.x=o.x+.9;game.p.z=o.z+1.1;game.p.dir=Math.PI+.7;view.zoom=view.zoomTo=12;view.focus.set(game.p.x,game.world.height(game.p.x,game.p.z)+.6,game.p.z);await frames(6);return[o.x,o.z,W.tall(o).toFixed(1)]},[kind,ok]);
const look=async(n,want)=>{await page.waitForTimeout(300);const t=await page.evaluate(()=>document.querySelector('#job').hidden?'':document.querySelector('#jobname').textContent);const good=want.test(t);if(!good)bad++;console.log(good?'ok  ':'FAILED ',n,'|',t);await snap('uc-'+n)};
const birch=await to('birch','Y.barkOn(o)>=6');console.log('birch',birch);await act(birch,/^Peel/);await look('bark',/curls? of birch bark/);
const small=await to('sapling','W.tall(o)>3.2');console.log('young spruce',small);await act(small,/thin logs/);await look('thin',/thin logs/);
await page.evaluate(()=>{game.give('axe')});
for(const [n,ok] of [['small','Y.logsIn(o)===3'],['big','Y.logsIn(o)>=6']]){const at=await to('spruce',ok);console.log(n,'spruce',at);if(!at)continue;await act(at,/^(Fell|Cut it down|Chop it down)/);await look(n,/logs?/)}
// thin logs in the bag, on the ground, stacked, and in a wall
await page.evaluate(async()=>{const R=await import('/src/rooms.js'),W=await import('/src/walling.js'),w=game.world,p=game.p,x=Math.round(p.x),z=Math.round(p.z);for(const q of [...w.near(x,z,7)])w.change(q,{gone:true});
 for(let i=0;i<4;i++){const m=W.setPiece(game,W.fitPiece(game,W.pieceAt(game,x-1.5+i,z-1.5,0),'stack'));if(i<2)m.thin=R.stepsOf(m).length;m.done=R.stepsOf(m).length;game.touch(m)}
 game.drop('thinlog',6,.2,undefined,x+2,z+1);game.drop('round',3,.2,undefined,x-2,z+1);game.give('thinlog',2,.2);p.x=x;p.z=z+1;view.zoom=view.zoomTo=9;view.focus.set(p.x,w.height(p.x,p.z)+.6,p.z);await frames(8)});await page.waitForTimeout(5000);await snap('uc-wood');
await page.click('text=Bag');await page.waitForTimeout(600);await snap('uc-bag');
await done();process.exit(bad?1:0);
