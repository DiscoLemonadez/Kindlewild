// The four small pictures on the screen where the season is chosen, taken in the game itself: node tools/shots-starts.mjs [out folder, assets by default]
import { page, base, done } from './shot.mjs';
const out = process.argv[2] || new URL('../assets', import.meta.url).pathname;
await page.setViewportSize({ width: 480, height: 270 });
for (const [id, hour] of [['spring', 10], ['summer', 13], ['fall', 17.5], ['winter', 14]]) {
  await page.goto(base + '/test.html?seed=7'); await page.waitForFunction('window.ready', null, { timeout: 90000 });
  await page.evaluate(async ([id, hour]) => {
    const { Game } = await import('./src/game.js'), n = new Game({ seed: 7, kit: ['axe', 'ferro', 'tarp'], start: id }), w = n.world; n.t = n.came * 1440 + hour * 60;
    let best, most = 1e9; for (let r = 0; r < 90; r += 2) for (let a = 0; a < 6.3; a += 0.2) { const x = n.p.x + Math.sin(a) * r, z = n.p.z + Math.cos(a) * r, d = Math.abs(w.bank(x, z) - 1.6) - w.open(x, z); if (d < most) { most = d; best = [x, z]; } }
    [n.p.x, n.p.z] = best; n.p.dir = 0.8; n._cover = null; const real = n.weather.at.bind(n.weather); n.weather.at = t => ({ ...real(t), cloud: 0.15, rain: 0, snow: 0, fog: 0, wind: 2 }); n.updateEnv(0);
    v.quality = 1; v.setGame(n); v.size(); v.zoom = v.zoomTo = 24; v.look = null; v.lookAt = -1e9; step(10, 0.15);
  }, [id, hour]);
  await page.screenshot({ path: `${out}/start-${id}.jpg`, type: 'jpeg', quality: 86, scale: 'device', timeout: 120000 });
}
await done();
