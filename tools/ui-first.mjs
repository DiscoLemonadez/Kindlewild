// What someone who has never played meets: How to Play on the way in, a full starting kit, a word about unspent points, and thoughts that no menu covers. node tools/ui-first.mjs [picture folder]
import { b, base, srv } from './shot.mjs'; import { mkdirSync } from 'fs';
let bad = 0; const ok = (c, t) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAILED', t); }, out = process.argv[2]; if (out) mkdirSync(out, { recursive: true });
const fresh = async (keep = {}) => {
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage(); p.on('pageerror', e => { console.log('[err]', e.stack); process.exit(1); });
  await p.addInitScript(k => { window.__test = 1; if (!localStorage.getItem('boreal-prefs-v1')) { localStorage.setItem('boreal-prefs-v1', '{"sound":0,"quality":"low"}'); for (const q in k) localStorage.setItem(q, JSON.stringify(k[q])); } }, keep);
  await p.goto(base + '/index.html'); await p.waitForSelector('.item', { timeout: 60000 }); return p;
};
const snap = (p, n) => out && p.screenshot({ path: `${out}/${n}.png`, timeout: 60000 }), h2 = p => p.locator('#front h2').first().innerText(), over = p => p.evaluate(() => { const f = document.getElementById('front'); return f.scrollHeight - innerHeight; });
const picked = p => p.evaluate(() => [...document.querySelectorAll('.gear [aria-pressed=true]')].map(e => e.dataset.k).join());

let p = await fresh(); await p.click('text=Start Game'); ok(await h2(p) === 'How to play', 'a new player reads How to Play first'); ok(await over(p) <= 0, 'and it fits'); await snap(p, 'first');
await p.keyboard.press('Escape'); ok(await p.locator('.menu').count() === 1, 'Esc leads back to the menu');
await p.click('text=Start Game'); ok(await h2(p) === 'New run', 'once is enough, even if he turned back'); await p.context().close();
p = await fresh(); await p.click('text=Start Game'); await p.click('text=Got it'); ok(await h2(p) === 'New run', 'and it leads on to the run'); await p.click('text=Next');
ok(await picked(p) === 'axe,ferro,tarp,blanket,pot', 'the kit has a pot and a blanket: ' + await picked(p)); ok(/Nothing left/.test(await p.innerText('.points')), 'and spends every point'); ok(await over(p) <= 0, 'the kit screen fits');
await p.click('.gear [data-k=pot]'); await p.click('button:has-text("Walk in")'); ok(/4 points are still unspent/.test(await p.innerText('.ends')), await p.innerText('.ends')); ok(await over(p) <= 0, 'still fits'); await snap(p, 'unspent');
await p.click('.gear [data-k=steel]'); ok(!await p.locator('.ends:visible').count() && await p.locator('button:text-is("Walk in")').count() === 1, 'a change of mind starts over'); await p.click('.gear [data-k=steel]'); await p.click('.gear [data-k=pot]');
await p.fill('#seed', '7'); await p.click('button:has-text("Walk in")'); await p.waitForFunction(() => document.getElementById('front').hidden && window.game, null, { timeout: 60000 }); ok(await p.evaluate(() => ['pot', 'blanket'].every(k => game.goods().some(s => s.id === k))), 'one press walks in with a full kit, and he has them');

// Drawing the forest is slow here, and only the menus matter from now on.
await p.evaluate(() => { const f = view.frame.bind(view); let i = 0, t = 0; view.frame = (d, m) => { t += d; if (++i % 30 === 0) { f(t, m); t = 0; } }; });
// Open menus all over the screen, with three long thoughts up, and see whether any column lies on them.
const lines = ['The driest twigs are still on the tree. Low on the spruces, the dead gray ones.', 'Close to wood, close to water, out of the wind. Two out of three would do.', 'Find a white birch. The loose bark peels right off, and it lights even damp.'];
const covered = () => p.evaluate(() => { const s = document.getElementById('says').getBoundingClientRect(), on = [...document.querySelectorAll('#ctx .col, #hud nav, #feel, #day')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.left < s.right && r.right > s.left && r.top < s.bottom && r.bottom > s.top; }); return s.left < 0 || s.right > innerWidth || s.top < 0 || s.bottom > innerHeight ? 'off the screen' : on.map(e => e.className || e.id || e.tagName).join(); });
const speak = () => p.evaluate(l => l.forEach(text => game.emit('say', { text })), lines), home = await (async () => { await speak(); return p.evaluate(() => document.getElementById('says').getBoundingClientRect().top); })(); let n = 0, hit = [];
for (const [w, h] of [[1280, 720], [1920, 1080], [1366, 768]]) { await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(300);
  for (const [x, y] of [[0.5, 0.5], [0.5, 0.35], [0.15, 0.4], [0.3, 0.7], [0.45, 0.8], [0.8, 0.5]]) { await p.keyboard.press('Escape'); await p.evaluate(() => { if (!document.getElementById('front').hidden) [...document.querySelectorAll('#front button')][0].click(); }); await speak(); await p.mouse.click(w * x, h * y, { button: 'right' });
    if (await p.locator('#ctx .more').count()) { await p.waitForTimeout(200); n++; const c = await covered(); if (c) hit.push(`${w} ${x},${y} short: ${c}`); await p.click('#ctx .more'); }
    const deep = await p.locator('#ctx > .col').nth(0).locator('.sub').count(); for (let i = -1; i < Math.min(deep, 3); i++) { if (i >= 0) await p.locator('#ctx > .col').nth(0).locator('.sub').nth(i).evaluate(e => e.open()); await p.waitForTimeout(420); n++; const c = await covered(); if (c) hit.push(`${w} ${x},${y} ${i}: ${c}`); }
    if (x === 0.45 || y === 0.35) await snap(p, `menu-${w}-${x}`); } }
ok(!hit.length && n > 30, `thoughts stay clear of ${n} open menus ${hit.join(' | ')}`);
await p.setViewportSize({ width: 1280, height: 720 }); await p.evaluate(() => { document.getElementById('says').replaceChildren(); }); await p.keyboard.press('Escape'); await speak(); await p.waitForTimeout(500); ok(Math.abs(await p.evaluate(() => document.getElementById('says').getBoundingClientRect().top) - home) < 3, 'and go back to their place after'); await p.context().close();

p = await fresh({ 'boreal-kit': ['axe', 'ferro', 'tarp'] }); await p.click('text=Start Game'); ok(await h2(p) === 'New run', 'someone who has played goes straight in'); await p.click('text=Next'); ok(/pot/.test(await picked(p)), 'the old starting kit becomes the new one'); await p.context().close();
p = await fresh({ 'boreal-kit': ['bow', 'knife'] }); await p.click('text=Start Game'); await p.click('text=Next'); ok(await picked(p) === 'knife,bow', 'a kit of his own is left alone: ' + await picked(p));
console.log(bad ? `${bad} FAILED` : 'all good'); await b.close(); srv.close(); process.exit(bad ? 1 : 0);
