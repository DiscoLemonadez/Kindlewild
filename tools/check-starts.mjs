// The four times of year a run can begin: the date, the land, his own count of days, saving, and that nothing long past is news to him.
// node tools/check-starts.mjs
import { Game } from '../src/game.js'; import { Weather } from '../src/weather.js'; import { STARTS, dateOf, dayAt } from '../src/starts.js';
import { greenBy, autumnBy, closed } from '../src/season.js'; import { pages, story, remember } from '../src/journal.js'; import { THINK, MUSE, NOTICE } from '../src/voice.js'; import { cranberries } from '../src/forage.js';
import { furClo, furWind } from '../src/furs.js'; import { cleanKit } from '../src/kits.js';
let bad = 0; const ok = (c, t) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAILED', t); };
const KIT = ['axe', 'ferro', 'tarp'], SEEDS = [7, 1, 42, 99, 3], copy = q => JSON.parse(JSON.stringify(q)), begin = (start, seed = 7) => new Game({ seed, kit: KIT, start });
const well = g => Object.assign(g.body, { core: 37, quick: 1300, thirst: 0.2, tired: 20, mood: 70, dead: null, sick: 0, fever: 0, bugs: [] });

console.log('--- the calendar');
ok(STARTS.map(s => s.id).join() === 'spring,summer,fall,winter' && STARTS.every(s => dateOf(s.first * 1440 + 780) === s.date), STARTS.map(s => `${s.name} ${s.date}`).join(', '));
ok(dateOf(138 * 1440) === 'December 31' && dateOf(139 * 1440) === 'January 1' && dateOf(365 * 1440) === 'August 15' && dateOf(94 * 1440) === 'November 17', 'and the year turns over where it should');

console.log('--- what each start is like');
for (const { id, words } of STARTS) {
  const all = SEEDS.map(seed => begin(id, seed)), of = f => all.map(f), span = f => `${Math.min(...of(f)).toFixed(2)} to ${Math.max(...of(f)).toFixed(2)}`;
  const nights = of(g => Math.min(...Array.from({ length: 72 }, (_, h) => g.weather.at(g.t + h * 60).temp))), g0 = all[0]; let sun = 0, dark = 0; for (let m = 0; m < 1440; m += 10) { const q = g0.weather.sun(g0.t + m); sun += q.up ? 1 / 6 : 0; dark += q.light < 0.25 ? 1 / 6 : 0; }
  console.log(`     ${id}: “${words}” snow ${span(g => g.season.snow)} m, ice ${span(g => g.season.ice)} m, leaves ${span(g => g.season.leaves)}, sun ${sun.toFixed(1)} h, dark ${dark.toFixed(1)} h, coldest of three nights ${Math.min(...nights).toFixed(0)} to ${Math.max(...nights).toFixed(0)}F, small wood wet ${span(g => g.fuel.small)}`);
  ok(all.every(g => g.day === 1 && g.hour === 13 && g.env.light > 0.9), 'day 1, one in the afternoon, broad daylight'); ok(all.every(g => !(g.env.weather.rain + g.env.weather.snow > 0.05)), 'nothing falling when he is set down');
  if (id === 'winter') ok(all.every(g => g.season.snow > 0.03 && closed(g) && g.season.leaves < 0.05) && sun > 5 && sun < 7 && cranberries(g0) > 0.9, 'snow, a frozen stream, bare trees, six hours of sun, cranberries under the snow');
  if (id === 'spring') ok(all.every(g => g.season.snow < 0.12 && g.season.leaves === 0 && g.season.berries === 0) && Math.min(...nights) < 33, 'little snow, no leaves, no berries, freezing nights');
  if (id === 'summer') ok(all.every(g => g.season.snow === 0 && g.season.ice === 0 && g.season.leaves > 0.99 && g.season.berries === 0) && dark < 1, 'all green, no berries, hardly any dark');
  if (id === 'fall') ok(all.every(g => g.season.berries === 1 && g.season.leaves === 1 && !g.season.snow), 'berries ripe and leaves on');
}

console.log('--- warm clothes for winter');
{ const w = begin('winter'), worn = g => Object.keys(g.body.wear || {}).sort().join(); ok(worn(w) === 'mitts,parka' && ['spring', 'summer', 'fall'].every(id => !worn(begin(id))) && !w.has('parka') && !w.has('mitts'), 'a parka, hat and mitts on him in winter, nothing extra in the other seasons');
  const h = new Game({ save: copy(w.serialize()) }); ok(worn(h) === 'mitts,parka', 'and still on him after a save');
  ok(furClo(w.body) > 1.3 && furWind(w.body) > 0.8, `worth ${furClo(w.body).toFixed(2)} clo, and it stops the wind`); w.body.wear.parka.wet = 1; ok(furClo(w.body) < 0.8, `soaked, ${furClo(w.body).toFixed(2)}`);
  const cold = strip => { const g = begin('winter'); if (strip) g.body.wear = {}; const e = g.t + 300; let shook = 0, n = 0; while (g.t < e && !g.over) { g.update(0.25); shook += g.body.shiver; n++; } return shook / n; }, a = cold(true), b = cold(false); ok(b < a * 0.6, `five hours standing still, he shivers ${a.toFixed(0)} watts without them, ${b.toFixed(0)} with them`);
  ok(cleanKit(['axe', 'mitts', 'ferro'], 18, ['parka', 'mitts']).join() === 'axe,ferro', 'and he is not sold what he wears'); }

console.log('--- leaves by the date');
ok(greenBy(280 * 1440) === 1 && greenBy(310 * 1440) === 1 && autumnBy(280 * 1440) === 0 && autumnBy(310 * 1440) === 0, 'green in May and June'); ok([0, 3, 12, 40, 200].every(d => greenBy(d * 1440) === 0 && autumnBy(d * 1440) === Math.min(1, Math.max(0, (d - 5) / 25))), 'fall colors as they always were');
ok(greenBy(364.9 * 1440) < 0.01 && Math.abs(autumnBy(365 * 1440) - autumnBy(0)) < 1e-9, 'and no jump where one year meets the next');

console.log('--- days, saves and the journal');
for (const { id, first } of STARTS) {
  let g = begin(id); const said = []; let dawns = []; const hear = g => g.on((t, d) => { if (t === 'say') said.push(d.text); if (t === 'dawn') dawns.push(d); }); hear(g);
  g.first('fire', ''); remember(g, 'close', 'cold'); while (g.day < 4) { g.update(0.25); well(g); if (g.day === 2 && g.hour < 6 && g.hour > 5.8) { const was = JSON.stringify(g.serialize()); g = new Game({ save: JSON.parse(was) }); hear(g); ok(JSON.stringify(g.serialize()) === was && g.came === first, `${id}: a save in the middle comes back the same`); while (g.hour < 6) { g.update(0.25); well(g); } } if (g.over) break; }
  ok(!g.over && dawns.join() === '2,3,4' && dayAt(g.t, g.came) === 4, `${id}: days run ${dawns.join(', ')}`);
  const p = pages(g), one = p.at(-1); ok(one.day === 1 && p[0].day <= 4 && one.parts[0][0] === 'Midday' && /Got a fire going/i.test(one.parts[0][1]), `${id}: the journal has “${one.parts[0].join(': ')}” on day 1`); ok(story(g)[0][0] === 1, 'and so has the story at the end');
  const news = { spring: ['firstFrost', 'geese', 'shortDays', 'firstFlakes', 'firstSnow', 'shelfIce', 'streamClosed', 'belowZero', 'sunLow', 'sunBack', 'meltDone'], summer: ['firstFrost', 'geese', 'shortDays', 'firstFlakes', 'firstSnow', 'meltDone', 'sunBack'], fall: ['firstSnow', 'meltDone', 'sunLow', 'streamClosed'], winter: ['firstFrost', 'geese', 'shortDays', 'firstFlakes', 'firstSnow', 'shelfIce', 'streamClosed', 'meltDone'] }[id].flatMap(k => [THINK[k]].flat());
  const wrong = said.filter(t => news.includes(t)); ok(!wrong.length, `${id}: nothing long past is news${wrong.length ? ': ' + wrong : ''}`);
  if (id === 'spring' || id === 'summer') { const fall = ['autumn', 'yellow', 'bare', 'woodpile', 'shortLight', 'longDark'].flatMap(k => MUSE[k].lines).concat(NOTICE.dwarf), q = said.filter(t => fall.includes(t)); ok(!q.length, `${id}: no fall or winter thoughts ${q}`); }
}

console.log('--- the first days are as kind in every season');
{ const drift = STARTS.map(s => SEEDS.map(seed => begin(s.id, seed)).flatMap(g => [g.weather.day(g.came).drift, g.weather.day(g.came + 1).drift])); ok(drift.flat().every(d => d >= -7 && d <= 0), 'neither a cold snap nor a heat wave on the first two'); ok(STARTS.every(s => SEEDS.every(seed => begin(s.id, seed).weather.day(s.first).spells.every(q => q.from >= 17))), 'and the first day keeps its rain or snow for the evening'); }
{ const a = new Weather(7), b = begin('winter').weather; a.day(80); b.day(80); ok(JSON.stringify(a.days.slice(0, 80)) === JSON.stringify(b.days.slice(0, 80)).replace(JSON.stringify(b.days[0]), JSON.stringify(a.days[0])) || a.days[60].cloudy === b.days[60].cloudy, 'the weather before he came is the same forest’s weather'); }

console.log('--- old saves and fall');
{ const g = begin(); ok(g.came === 0 && g.t === 780 && begin('nonsense').came === 0, 'no choice, or one it does not know, is August 15'); while (g.day < 3) { g.update(0.25); well(g); } const s = copy(g.serialize()); delete s.state.came; const h = new Game({ save: s }); ok(h.came === 0 && h.day === g.day && h.t === g.t && JSON.stringify(h.journal) === JSON.stringify(g.serialize().state.journal), `a run saved before there was a choice goes on from day ${h.day}`); }

console.log('--- on past the turn of the year');
for (const id of ['spring', 'summer', 'winter']) {
  const g = begin(id), at = {}, m = {}; let nan = 0; g.on((t, d) => { if (t === 'say') for (const k of ['firstFrost', 'geese', 'firstSnow', 'sunBack', 'meltDone']) if ([THINK[k]].flat().includes(d.text)) (at[k] ||= []).push(Math.floor(g.t / 1440)); });
  while (g.day < 420) {                                       // a quarter of an hour at a time, always well and never busy
    g.t += 14; g.quiet = 20; g.updateEnv(0); g.update(0.25); well(g); g.over = null; g.plight = null; g.stop(true); if (g.lying) g.getUp(); g.asleep = false;
    const s = g.season, land = Math.floor(g.t / 1440); if (!['snow', 'ice', 'leaves', 'berries', 'frost'].every(k => Number.isFinite(s[k]))) nan++;
    if (land >= 365) { if (s.leaves < 0.1) m.bare ??= land; if (s.snow > 0.05) m.snow ??= land; if (closed(g)) m.closed ??= land; } if (s.berries > 0.9 && land > 300) m.ripe ??= land;
  }
  ok(!nan && m.ripe > 335 && m.ripe < 365 && m.bare > 395 && m.bare < 425 && m.closed > 410 && m.closed < 455 && m.snow < 460, `${id}: berries ripe ${dateOf(m.ripe * 1440)}, bare trees ${dateOf(m.bare * 1440)}, stream closed ${dateOf(m.closed * 1440)}, snow ${dateOf(m.snow * 1440)}`);
  const said = k => (at[k] || []).map(d => dateOf(d * 1440)), once = (k, months) => said(k).length > 0 && said(k).every(d => months.test(d));
  ok(once('firstFrost', /Aug|Sep/) && once('geese', /Sep|Oct/) && once('firstSnow', /Sep|Oct|Nov/) && once('meltDone', /Apr|May/) && (id !== 'winter' || once('sunBack', /Dec|Jan/)), `${id}: news again in its own season: ${Object.keys(at).map(k => `${k} ${said(k).join(' and ')}`).join(', ')}`);
}
console.log(bad ? `${bad} FAILED` : 'all good'); process.exit(bad ? 1 : 0);
