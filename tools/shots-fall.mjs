// A tree coming down: standing, falling, the last moment, on the ground, and half stripped. node tools/shots-fall.mjs <out folder> [birch spruce snag]. MEASURE=1 prints the models' sizes. LEAVES (0 to 1), TURN of the year, SNOW, ZOOM.
import { page, base, done } from './shot.mjs'; import fs from 'fs';
const out = process.argv[2] || '/tmp/fall', kinds = process.argv.slice(3); fs.mkdirSync(out, { recursive: true }); if (!kinds.length) kinds.push('birch', 'spruce', 'snag');
await page.goto(base + '/test.html?seed=7'); await page.waitForFunction('window.ready', null, { timeout: 60000 });
if (process.env.MEASURE) console.log(await page.evaluate(() => {
  const out = []; for (const k of ['birch', 'spruce', 'snag', 'char']) for (let i = 0; i < 3; i++) for (const p of v.M[k + i] || []) {
    const P = p.geo.attributes.position, R = Array.from({ length: 9 }, () => []); let top = 0, wide = 0; for (let n = 0; n < P.count; n++) { const y = P.getY(n), r = Math.hypot(P.getX(n), P.getZ(n)); top = Math.max(top, y); wide = Math.max(wide, r); const q = R[Math.max(0, Math.min(8, Math.floor(y)))]; q.push(r); }
    out.push(`${k}${i} ${p.trunk ? 'wood ' : 'leaf '} ${p.geo.attributes.position.count} verts top ${top.toFixed(2)} wide ${wide.toFixed(2)} least radius by metre ${R.map(q => q.length ? Math.min(...q).toFixed(2) + '/' + q.sort((a, b) => a - b)[q.length >> 1].toFixed(2) : '-').join(' ')} ${Object.keys(p.geo.attributes)} map ${p.mat.map && p.mat.map.name} paint ${p.mat.userData.paint}`);
  } return out.join('\n'); }));
for (const kind of kinds) {
  const say = await page.evaluate(([kind, leaves, turn, snow, ZOOM]) => {
    const w = g.world, p = g.p; g.update = () => {}; g.weather.at = () => ({ temp: 45, cloud: .15, rain: 0, snow: 0, wind: 3, from: 0.6, hum: .5 }); g.t = 13 * 60; Object.assign(g.season, { leaves, turn, snow });
    window.home ||= { x: p.x, z: p.z }; let o; for (o of [...w.near(home.x, home.z, 70)].filter(o => o.kind === kind && !o.gone && w.bank(o.x, o.z) > 5 && o.scale > .95).sort((a, b) => w.open(b.x, b.z) - w.open(a.x, a.z))) break; if (!o) return 'none';
    for (const t of [...g.things]) g.removeThing(t); const side = Math.atan2(v.back.z, -v.back.x), dir = side; for (const q of [...w.near(o.x + Math.sin(dir) * 3, o.z + Math.cos(dir) * 3, 6)]) if (q !== o && q.kind !== 'boulder') w.change(q, { gone: true });
    window.o = o; window.dir = dir; p.x = o.x + Math.sin(dir) * 4.5 + v.back.x * 2.6; p.z = o.z + Math.cos(dir) * 4.5 + v.back.z * 2.6; p.dir = Math.atan2(-v.back.x, -v.back.z); g._cover = null; g.updateEnv(0); Object.assign(g.season, { leaves, turn, snow });
    v.focus.y = -99; v.zoom = v.zoomTo = +ZOOM; v.look = null; v.lookAt = -1e9; step(6, .1); return `${kind}${o.variant} scale ${o.scale.toFixed(2)} tint ${o.tint.toFixed(2)}`;
  }, [kind, +(process.env.LEAVES ?? .6), +(process.env.TURN ?? 0), +(process.env.SNOW ?? 0), process.env.ZOOM || 11]); console.log(say); if (say === 'none') continue;
  const shot = n => page.screenshot({ path: `${out}/${kind}-${n}.jpg`, type: 'jpeg', quality: 90, timeout: 120000 });
  await shot('1stand');
  await page.evaluate(async kind => { const S = await import('./src/season.js'), W = { birch: [4, 3, 0, 0], spruce: [5, 2, 5, 1], snag: [4, 2, 0, 0] }[kind]; g.world.change(o, { gone: true }); window.t = g.addThing({ type: 'trunk', kind, x: o.x, z: o.z, rot: dir, scale: o.scale, variant: o.variant, tint: o.tint, rounds: W[0], limbs: W[1], boughs: W[2], poles: W[3], wet: .5, felled: g.t, turn: o.rot, bare: 0, tone: (S.treeTone || (() => [1, 1, 1]))(o, g.t, g.season.leaves) }); g.emit('fell', { o, t }); v.falling[0].a = .8; step(2, .0001); }, kind); await shot('2fall');
  await page.evaluate(() => { v.falling[0].a = v.falling[0].stop - .002; v.falling[0].v = 0; step(2, .0001); }); await shot('3last');
  await page.evaluate(() => { v.falling[0].a = 9; step(3, .02); }); await shot('4lies');
  await page.evaluate(() => { t.limbs = Math.ceil(t.limbs / 2) - (t.kind === 'spruce' ? 0 : 0); t.boughs = Math.floor(t.boughs / 2); g.touch(t); step(2, .05); }); await shot('5half');
  await page.evaluate(() => { t.rounds = 2; g.touch(t); step(2, .05); }); await shot('6cut');
  await page.evaluate(() => { t.limbs = t.boughs = t.poles = 0; t.rounds = 3; g.touch(t); step(2, .05); }); await shot('7bare');
}
await done();
