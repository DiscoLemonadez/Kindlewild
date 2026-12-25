// The man as he is drawn in the game, turned and undressed. node tools/look-man.mjs <out folder> [now|simple|real ...]   LOOK=grounded LIGHT=noon,night VIEW=turn|game|pose
import { b, base, srv } from './shot.mjs'; import fs from 'fs';
const out = process.argv[2], men = process.argv.slice(3), view = process.env.VIEW || 'turn', lights = (process.env.LIGHT || 'noon').split(','), W = +process.env.W || 1800, H = +process.env.H || 620; fs.mkdirSync(out, { recursive: true });
for (const man of men.length ? men : ['now', 'simple', 'real']) {
  const page = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 }); page.on('pageerror', e => console.log('[err]', e.stack)); page.on('console', m => { const t = m.text(); if (!/GPU stall|swiftshader|404/i.test(t)) console.log('[c]', t.slice(0, 1200)); });
  await page.goto(base + `/test.html?seed=7&look=${process.env.LOOK || 'grounded'}${man === 'now' ? '' : '&man=' + man}${process.env.INK ? '&ink=' + process.env.INK : ''}`); await page.waitForFunction('window.ready', null, { timeout: 90000 });
  for (const light of lights) {
    const err = await page.evaluate(async ([view, light, tilt]) => {
      const { Person } = await import('./src/person.js'), { loadArt } = await import('./src/art.js'), p = g.p, w = g.world, real = window.real ||= g.weather.at.bind(g.weather);
      g.weather.at = t => ({ ...real(t), cloud: .15, rain: 0, wind: 2, fog: 0 }); g.t = { noon: 11, dusk: 20.6, night: 24 }[light] * 60; g._cover = null; g.updateEnv(0);
      if (!window.crowd) {
        let best = null; for (let r = 0; r < 80; r += 2) for (let a = 0; a < 6.3; a += .3) { const X = p.x + Math.sin(a) * r, Z = p.z + Math.cos(a) * r; if (w.bank(X, Z) < 9) continue; const n = [...w.near(X + 3, Z + 3, 13)].filter(o => !o.gone && ['spruce', 'birch', 'snag'].includes(o.kind)).length + 3 * Math.abs(w.height(X + 4, Z) - w.height(X - 4, Z)) + 3 * Math.abs(w.height(X, Z + 4) - w.height(X, Z - 4)); if (!best || n < best[0]) best = [n, X, Z]; }
        p.x = best[1]; p.z = best[2]; for (const o of [...w.near(p.x + 4, p.z + 4, 13)]) w.change(o, { gone: true });
        const art = await loadArt('assets/'), sets = view === 'pose' ? ['walk', 'walk2', 'run', 'chop', 'chop2', 'kneel', 'saw', 'sit', 'reach', 'cold'] : ['jacket', 'jacket', 'jacket', 'jacket', 'sweater', 'sweater', 'sweater', 'under', 'under', 'under'], yaw = [0, 1.57, 3.14, 2.5, 0, 1.57, 3.14, 0, 1.57, 3.14];
        window.crowd = sets.map((s, i) => {
          const who = i ? new Person(v.scene, art, v.props) : v.person, me = Object.create(g), u = i - (sets.length - 1) / 2, off = { sweater: { jacket: true }, under: { jacket: true, sweater: true, shirt: true, boots: true } }[s] || {};
          me.p = { ...p, x: p.x + u * .7071 * 1.02, z: p.z - u * .7071 * 1.02 }; me.body = { ...g.body, off: view === 'pose' ? {} : off, away: { ...off }, shiver: 0 }; Object.defineProperty(me, 'bag', { value: view === 'pose' ? i % 2 === 1 : i !== 3 }); me.env = { ...g.env, load: 20 }; me.things = [];
          if (view === 'pose') { me.moving = { walk: 1, walk2: 1, run: 3 }[s] || 0; me.sitting = s === 'sit'; const pose = s.replace(/\d/, ''); if (['chop', 'kneel', 'saw', 'reach'].includes(pose)) me.current = { phase: 'work', time: 9, spent: 1, pose }; me.has = id => id === 'axe'; if (s === 'cold') me.body = { ...me.body, temp: 34, shiver: 60 }; }
          else Object.assign(me, { moving: 0, sitting: false, lying: false }); v.see = () => { v.grading.u.uSee.value.z = 0; }; Object.defineProperty(me, 'current', { value: me.current, writable: true });
          return { who, me, turn: view === 'pose' ? .7 : yaw[i], s };
        });
        const L = v.person.update.bind(v.person); v.person.update = () => {}; crowd[0].draw = L; for (const c of crowd) c.draw ||= c.who.update.bind(c.who);
      }
      {
        v.quality = 1; v.sun.shadow.mapSize.set(2048, 2048); const zoom = view === 'game' ? 17 : +tilt || 10.6; v.zoom = v.zoomTo = zoom; v.vista = 0; v.reachOut = () => zoom; v.look = null; v.lookAt = -1e9; const grade = v.grading.render; v.grading.render = () => {}; for (let i = 0; i < 30; i++) v.frame(.1);
        crowd.forEach((c, i) => { const y = w.height(c.me.p.x, c.me.p.z); c.me.p.dir = Math.PI / 4 + c.turn; const n = { walk: 40, walk2: 52, run: 33, chop: 58, chop2: 88 }[c.s] || 70; for (let k = 0; k < n; k++) c.draw(c.me, y, 1 / 60); if (i) { const mine = c.who.light, his = v.person.light; for (const k of ['tone', 'ink', 'from']) mine[k].value = his[k].value; Object.defineProperty(mine.soft, 'value', { get: () => his.soft.value, set() {}, configurable: true }); } });      // all in the first man's light
        v.grading.render = grade; v.lastFill = null; v.frame(.016); if (view === 'turn') { v.scene.traverse(o => { if (o.isInstancedMesh) o.layers.disableAll(); }); v.lastFill = null; v.frame(.016); } await new Promise(r => setTimeout(r, 30));
      }
    }, [view, light, process.env.ZOOM]).catch(e => e.stack); if (err) console.log(err);
    await page.screenshot({ path: `${out}/${man}${process.env.INK || ''}-${view}-${light}.png`, timeout: 180000 });
  }
  await page.close();
}
await b.close(); srv.close();
