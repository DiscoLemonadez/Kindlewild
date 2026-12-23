// Packs every model in art/ into assets/models.json, the one file the game loads.
// Run it after adding or changing a model: node tools/pack-models.mjs
import fs from 'fs';
const from = new URL('../art/', import.meta.url), to = new URL('../assets/models.json', import.meta.url);
const files = fs.readdirSync(from).filter(f => f.endsWith('.glb')).sort();
const rows = files.map(f => JSON.stringify({ name: f.slice(0, -4), glb: fs.readFileSync(new URL(f, from)).toString('base64') }));
fs.writeFileSync(to, `[\n${rows.join(',\n')}\n]\n`);
console.log(`${files.length} models, ${(fs.statSync(to).size / 1e6).toFixed(1)} MB`);
