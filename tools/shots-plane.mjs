// The plane bringing him in, as a run of stills. Nothing in the game uses this yet. node tools/shots-plane.mjs <out folder> [land beach size run away alone winter winterrun]   SCALE=2, SEED, PAINT=red|yellow|green
import { b, base, done } from './shot.mjs'; import fs from 'fs';
const out = process.argv[2] || '/tmp/opening', want = process.argv.slice(3), all = ['land', 'beach', 'run', 'away', 'alone', 'winter', 'winterrun']; fs.mkdirSync(out, { recursive: true });
const page = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: +(process.env.SCALE || 1) }); page.on('pageerror', e => { console.log('[err]', e.stack); process.exit(1); });
await page.goto(base + '/test.html?seed=' + (process.env.SEED || 7)); await page.waitForFunction('window.ready', null, { timeout: 90000 });
const spot = await page.evaluate(async ([paint, model]) => {
  const THREE = await import('three'), { makePlane } = await import(model), F = await import('/src/ford.js'), w = g.world, L = w.lake;
  const real = g.weather.at.bind(g.weather); window.cloud = .15; g.weather.at = t => ({ ...real(t), cloud, rain: 0, snow: 0, wind: 2 }); g.asks = false; g.update = () => {};
  // A beach with few trees in front of it and none in the way of the wings.
  let best = null;
  for (let a = 0; a < 6.28; a += .03) for (let d = 340; d > 20; d -= .5) { const x = L.x + Math.sin(a) * d, z = L.z + Math.cos(a) * d; if (w.places.edge(L, x, z) >= 1.2) continue;
    if (w.places.reedy(x, z) || Math.abs(x - w.riverCentre(L.k, z)) < 45) break; let bad = 0; for (const o of w.near(x, z, 24)) { if (!/spruce|birch|snag|willow|alder/.test(o.kind)) continue; const out = (o.x - x) * Math.sin(a) + (o.z - z) * Math.cos(a), side = Math.abs((o.x - x) * Math.cos(a) - (o.z - z) * Math.sin(a)); if (out < 5 && side < 10) bad += 3; else if (out < 10 && side < 6) bad += 1.5; else if (out < 5) bad += .6; }
    const deep = F.depthAt(g, x - Math.sin(a) * 7, z - Math.cos(a) * 7); if (deep < .7) bad += 6; if (!best || bad < best.bad) best = { a, x, z, bad, deep }; break; }
  const inn = { x: -Math.sin(best.a), z: -Math.cos(best.a) }, along = { x: Math.cos(best.a), z: -Math.sin(best.a) };
  window.S = { heel: model.includes('big') ? 5.4 : 3.9, THREE, makePlane, best, inn, along, extra: [], at: (i, k) => ({ x: best.x + inn.x * i + along.x * k, z: best.z + inn.z * i + along.z * k }) };
  v.leanTo = () => S.lean || new THREE.Vector3(); v.backdrop = g;
  // Foam: two trails from the floats that spread and fade, broken by noise. hard: how much of it is white.
  S.wake = (from, dir, long, wide, hard, tracks) => { const W = 256, H = 1024, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), im = x.createImageData(W, H), R = (i, j) => { const q = Math.sin(i * 127.1 + j * 311.7) * 43758.5; return q - Math.floor(q); }, N = (a, b) => { const i = Math.floor(a), j = Math.floor(b), f = a - i, h = b - j, u = f * f * (3 - 2 * f), t = h * h * (3 - 2 * h); return (R(i, j) * (1 - u) + R(i + 1, j) * u) * (1 - t) + (R(i, j + 1) * (1 - u) + R(i + 1, j + 1) * u) * t; };
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const t = j / H, u = (i / W - .5) * wide, d = t * long, n = N(u * 2.2, d * 1.3) * .6 + N(u * 6, d * 3.4) * .4; let a = 0;
      if (tracks) { for (const k of [-.92, .92]) a = Math.max(a, Math.abs(u - k) < .17 ? .5 + .15 * n : Math.abs(Math.abs(u - k) - .2) < .05 ? .22 : 0); if (Math.abs(u) < .08) a = Math.max(a, .4); a *= Math.min(1, (1 - t) * 3); }
      else for (const k of [-.98, .98]) { const spread = .26 + d * .035, off = Math.abs(u - k * (1 + d * .012)), e = Math.max(0, 1 - off / spread), edge = Math.max(0, 1 - Math.abs(Math.abs(u) - 1.2 - d * .15) / (.18 + d * .02)) * .45; a = Math.max(a, Math.min(1, Math.max(e * 1.25, edge) * 1.5 * Math.max(0, n * 1.9 - .35 - t * .55)) * (1 - t) ** .8 * hard); }
      const q = (j * W + i) * 4, c = tracks ? [96, 112, 132] : [214, 224, 224]; im.data.set([...c, a * 255], q); }
    x.putImageData(im, 0, 0); const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(wide, long), new THREE.MeshLambertMaterial({ map: tex, transparent: true, depthWrite: false })); m.geometry.rotateX(-Math.PI / 2); m.renderOrder = 3; m.receiveShadow = true;
    m.rotation.y = Math.atan2(-dir.x, -dir.z); m.position.set(from.x - dir.x * long / 2, .03, from.z - dir.z * long / 2); v.scene.add(m); S.extra.push(m); };
  S.spray = (list, size, strong) => { for (const [x, y, z, k = 1] of list) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: v.puff, color: 0xaab8bc, transparent: true, opacity: strong, depthWrite: false })); s.position.set(x, y, z); s.scale.setScalar(size * k); s.renderOrder = 5; v.scene.add(s); S.extra.push(s); } };
  S.clear = () => { for (const o of S.extra) v.scene.remove(o); S.extra = []; };
  S.plane = (feet, p, dir, y, { pitch = 0, bank = 0, on = true } = {}) => { const q = makePlane({ feet, livery: paint }); q.run(on); q.group.rotation.order = 'YXZ'; q.group.position.set(p.x, y, p.z); q.group.rotation.set(-pitch, Math.atan2(dir.x, dir.z), bank); v.scene.add(q.group); S.extra.push(q.group); return q; };
  S.man = (p, look, pack) => { g.p.x = p.x; g.p.z = p.z; g.p.dir = Math.atan2(look.x - p.x, look.z - p.z); g._cover = null; v.person.neck = null; if (pack && g.setPackDown) g.setPackDown(pack.x, pack.z); };
  S.look = (at, zoom, y = 0) => { const p = g.p, h = v.footing(p.x, p.z) + .6; S.lean = new THREE.Vector3(at.x - p.x, y - h, at.z - p.z); v.zoom = v.zoomTo = zoom; };
  S.near = n => { const want = best.a + n; return Math.round(want / (Math.PI / 4)) * Math.PI / 4; };
  return { ...best, L: [L.a, L.b] };
}, [process.env.PAINT || 'red', process.env.PLANE || '/src/plane.js']);
console.log(JSON.stringify(spot));
for (const n of want.length ? want : all) {
  await page.evaluate(n => { const { at, inn, along } = S, turn = (d, a) => ({ x: d.x * Math.cos(a) + d.z * Math.sin(a), z: d.z * Math.cos(a) - d.x * Math.sin(a) }); S.clear(); S.lean = null; v.person.group.visible = true;
    const winter = n.startsWith('winter'); g.t = { land: 16.2, beach: 16.6, size: 16.6, run: 17.2, away: 17.3, alone: 17.6 }[n] * 60 || (92 * 1440 + 12.2 * 60);
    if (winter) { Object.assign(g.season, { snow: .26, leaves: 0, bloom: 0, berries: .3, ice: .3, frost: 0 }); g.body.wear = { parka: { wet: 0 }, mitts: { wet: 0 } }; }
    v.snowShown = undefined; v.year = null; g.updateEnv(0); v.face(S.near(.5));
    // Placed by the picture: metres to the right and up from the middle, with him at a set spot in it.
    const yaw = S.near(.5), R = { x: Math.cos(yaw), z: -Math.sin(yaw) }, U = { x: -Math.sin(yaw), z: -Math.cos(yaw) }, him = at(-1.9, 2.6), way = (u, k) => { const l = Math.hypot(u, k); return { x: (R.x * u + U.x * k) / l, z: (R.z * u + U.z * k) / l }; };
    const frame = (u, k) => { const m = { x: him.x - R.x * u - U.x * k * 1.41, z: him.z - R.z * u - U.z * k * 1.41 }; return { mid: m, on: (a, b) => ({ x: m.x + R.x * a + U.x * b * 1.41, z: m.z + R.z * a + U.z * b * 1.41 }) }; };
    const heel = { floats: 3.7, skis: 6.6 };
    if (n === 'land') { const f = frame(-11, -9), d = way(1, -.35), p = f.on(4, 1.5); S.man(him, p); v.person.group.visible = false; S.plane('floats', p, d, .25, { pitch: .07 }); S.wake({ x: p.x - d.x * .5, z: p.z - d.z * .5 }, d, 13, 7, 1); for (let i = 0; i < 26; i++) { const k = i % 2 ? 1 : -1, b = 1 + i * .32, r = k * (1.05 + (i * 7 % 5) * .12 + i * .03); S.spray([[p.x - d.x * b + d.z * r, .35 + (i * 5 % 7) * .09, p.z - d.z * b - d.x * r]], 1.2 + (i * 3 % 4) * .3, .30); } S.look(f.mid, 38); }
    if (n === 'beach') { const d = turn(inn, .18); S.man(at(-1.9, 2.6), at(3.5, .5), at(-2.3, 1.1)); S.plane('floats', at(heel.floats + .2, 1.1), d, .02, { on: false, pitch: .02 }); S.look(at(2.6, 1), 20, .8); }
    if (n === 'size') { const d = turn(inn, .18); S.man(at(-1.9, 2.6), at(3.5, .5), at(-2.3, 1.1)); S.plane('floats', at(S.heel, 1.1), d, .02, { on: false, pitch: .02 }); S.look(at(3.6, .5), 23, .8); }      // the same view for every plane, to compare them
    if (n === 'run') { const f = frame(-10, -7), d = way(1, .3), p = f.on(8, 3); S.man(him, p); S.plane('floats', p, d, .12, { pitch: .05 }); S.wake({ x: p.x - d.x, z: p.z - d.z }, d, 25, 11, 1); for (let i = 0; i < 24; i++) { const k = i % 2 ? 1 : -1, b = 1 + i * .3, r = k * (1.1 + (i * 7 % 5) * .1 + i * .04); S.spray([[p.x - d.x * b + d.z * r, .3 + (i * 5 % 7) * .08, p.z - d.z * b - d.x * r]], 1.1 + (i * 3 % 4) * .3, .28); } S.look(f.mid, 44); }
    if (n === 'away') { const f = frame(-10, -8), d = way(1, .55), p = f.on(8, -2); S.man(him, p); S.plane('floats', p, d, 9, { pitch: .14, bank: -.16 }); S.look(f.mid, 48); }
    if (n === 'alone') { const f = frame(-3, -3); S.man(him, f.on(10, 14)); S.look(f.mid, 24); }
    if (n === 'winter') { const d = turn(inn, .35); S.man(at(-1.2, 3.4), at(6, 1), at(-1.6, 1.9)); S.plane('skis', at(heel.skis, 0), d, .02, { on: false }); S.look(at(3.6, 1.2), 20, .8); }
    if (n === 'winterrun') { const f = frame(-10, -7), d = way(1, .3), p = f.on(8, 3); S.man(him, p); S.plane('skis', p, d, .05); S.wake({ x: p.x + d.x, z: p.z + d.z }, d, 24, 8, 1, true); for (let i = 0; i < 34; i++) { const b = 1.4 + i * .3, r = Math.sin(i * 2.4) * (1 + i * .08); S.spray([[p.x - d.x * b + d.z * r, .5 + (i * 5 % 7) * .12, p.z - d.z * b - d.x * r]], 1.4 + i * .05, .26); } S.look(f.mid, 44); }
    g.updateEnv(0); v.focus.y = 999; v.tiles.forEach(t => v.dropTile(t)); v.tiles.clear(); for (let i = 0; i < 25; i++) { const r = v.r.render; if (i < 22) v.r.render = () => {}; step(1, .1); v.r.render = r; }
  }, n);
  await page.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 92, timeout: 120000 }); console.log(n);
}
await done();
