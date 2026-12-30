// Puts together the page for trying something out before it goes live: the game as it stands, plus one extra script. node tools/try-page.mjs <out folder> <script in tools>
import fs from 'fs'; import path from 'path';
const root = new URL('..', import.meta.url).pathname, [out, extra] = process.argv.slice(2); if (!out || !extra) throw new Error('needs a folder and a script');
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true }); for (const k of ['src', 'lib', 'assets', 'style.css']) fs.cpSync(path.join(root, k), path.join(out, k), { recursive: true });
fs.copyFileSync(path.join(root, 'tools', extra), path.join(out, extra)); fs.writeFileSync(path.join(out, 'index.html'), fs.readFileSync(path.join(root, 'index.html'), 'utf8').replace('<script type="module"', `<script src="./${extra}"></script>\n<script type="module"`));
const all = fs.readdirSync(out, { recursive: true, withFileTypes: true }).filter(f => f.isFile()).map(f => path.join(f.parentPath, f.name)); console.log(all.length, 'files,', (all.reduce((n, f) => n + fs.statSync(f).size, 0) / 1e6).toFixed(1), 'MB');
