// Packs every model in art/ into assets/models.json, which the game loads at the start, and each person_<name>.glb into its own assets/person-<name>.json, fetched when that person is picked.
// Run it after adding or changing a model: node tools/pack-models.mjs
import fs from 'fs';
const from = new URL('../art/', import.meta.url), to = new URL('../assets/models.json', import.meta.url);
const all = fs.readdirSync(from).filter(f => f.endsWith('.glb')).sort(), files = all.filter(f => !f.startsWith('person_')), read = f => fs.readFileSync(new URL(f, from)).toString('base64');
for (const f of all) if (!files.includes(f)) fs.writeFileSync(new URL(`../assets/${f.slice(0, -4).replace('_', '-')}.json`, import.meta.url), JSON.stringify({ glb: read(f) }) + '\n');
const rows = files.map(f => JSON.stringify({ name: f.slice(0, -4), glb: read(f) }));
fs.writeFileSync(to, `[\n${rows.join(',\n')}\n]\n`);
console.log(`${files.length} models, ${(fs.statSync(to).size / 1e6).toFixed(1)} MB`);
