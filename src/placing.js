// Choosing a spot for something to build. A see-through picture of it follows the pointer along the grid. The game keeps running meanwhile.
import * as THREE from 'three';
import { menuFor } from './actions.js';
import { newFire } from './fire.js';
import { CELL, QUARTER, boxAt, onGrid, fitted } from './layout.js';
import { shared } from './models.js';
import { LODGES, lodgeSteps } from './lodges.js';
import { barrier, barriers, passes } from './lee.js';

const CREAM = new THREE.Color(1, 0.93, 0.74), BAD = new THREE.Color(0.9, 0.32, 0.2), HALF = 5.5;
// What it will look like, finished or nearly so.
const PICTURE = {
  fire: () => ({ type: 'fire', fire: newFire() }), bed: () => ({ type: 'bed', bed: 3 }), raised: () => ({ type: 'bed', logs: 2, slats: 2, bed: 2 }), hut: () => ({ type: 'hut', ribs: 3, lattice: 2, debris: 8, bed: 0, door: 0 }),
  rack: () => ({ type: 'rack', items: [] }), stack: () => ({ type: 'pile', stack: true, items: [{ id: 'split', n: 16 }] }), post: () => ({ type: 'post' }), forkpost: () => ({ type: 'post', fork: 1 }), seat: () => ({ type: 'stump', seat: true, kind: 'snag', scale: 1.15 }), cairn: () => ({ type: 'cairn' }), carving: () => ({ type: 'carving', work: 0 }), pit: () => ({ type: 'pit', depth: 1 }),
};
for (const [k, K] of Object.entries(LODGES)) PICTURE[k] = () => ({ type: K.store ? 'store' : 'lodge', kind: k, done: lodgeSteps({ kind: k }), skin: [], items: [] });
PICTURE.firebase = () => ({ ...PICTURE.fire(), base: true }); PICTURE.firesnow = PICTURE.fire;

export class Placing {
  // recipe: { key, name, water }. at: where to begin, if it was chosen from the ground menu.
  constructor(view, game, recipe, line, at, own) {
    Object.assign(this, { view, game, recipe, line, pointer: null, open: true, why: null, age: 1, free: false, start: at });
    this.grid = own || onGrid(recipe.key); this.turned = Math.round(game.p.dir / QUARTER) * QUARTER; this.seen = 0; if (LODGES[recipe.key]) this.faint = 0.42;
    if (this.grid) { this.tone = CREAM.clone(); this.paints = new Map(); this.group = new THREE.Group(); this.floor = this.makeFloor(); view.scene.add(this.group, this.floor); }
    if (!own) this.tell();
  }
  // The same line the ground menu would offer at this spot.
  entry(at) { return menuFor(this.game, at, [], []).at(-1).entries.find(e => e.key === this.recipe.key); }
  tell() {
    const r = this.recipe, text = this.why || `Click ${r.water ? 'the stream' : 'the ground'} where the ${r.name.toLowerCase()} should go`;
    this.line.hidden = !this.open; if (this.said === text) return; this.said = text;
    this.line.classList.toggle('bad', !!this.why);
    this.line.replaceChildren(text, Object.assign(document.createElement('small'), { textContent: this.grid ? 'R turns it. ' + (LODGES[r.key] ? '' : 'Hold Alt to place it off the grid. ') + 'Esc or right-click to stop' : 'Esc or right-click to stop' }));
  }
  look() {
    const p = this.pointer ? this.view.ground(this.pointer.x, this.pointer.y) : this.start; if (!p) return null;
    const at = this.at = this.grid ? { ...fitted(this.game, this.recipe.key, p.x, p.z, this.turned, this.free), key: this.recipe.key } : p, e = this.entry(at);
    this.why = !e ? (this.recipe.water ? 'That has to go in the stream' : 'Not in the water') : e.why || null;
    if (this.grid) this.aim = at; else this.view.mark(at, 1);
    this.tell(); return e;
  }
  // R: a quarter turn, or a small one off the grid.
  turn() { if (!this.grid || !this.open) return false; this.turned += this.free ? Math.PI / 12 : QUARTER; this.look(); return true; }
  loose(on) { if (!this.grid || this.free === on || LODGES[this.recipe.key]) return; this.free = on; if (!on) this.turned = Math.round(this.turned / QUARTER) * QUARTER; this.look(); }
  click(x, y) {
    this.pointer = { x, y }; const e = this.look();
    if (this.why) return this.game.say(`${this.why}.`);
    this.job = { ...e }; this.game.order(this.job); this.close();
  }
  close() { this.open = false; this.line.hidden = true; if (!this.grid) this.view.mark(null); }
  remove() { this.close(); if (!this.grid) return; this.empty(); this.view.scene.remove(this.group, this.floor); this.floor.geometry.dispose(); this.floor.material.dispose(); this.floor.children[0].material.dispose(); for (const two of this.paints.values()) two.forEach(m => m.dispose()); }
  // Once chosen, a faint picture stays until the work begins to show.
  waiting() { const g = this.game; return !!this.job && (g.current === this.job || g.queue.includes(this.job)); }
  frame(dt) {
    const p = this.pointer, still = p && this.was && p.x === this.was[0] && p.y === this.was[1]; this.age += dt;
    if (this.open && (!still || this.age > 0.2)) { this.age = 0; this.was = p && [p.x, p.y]; this.look(); }
    if (!this.grid) return this.open;
    if (this.aim) this.glide(dt);
    const stay = this.open || this.waiting(), want = this.open ? 1 : stay ? 0.55 : 0; this.seen += (want - this.seen) * (1 - Math.exp(-dt * 12));
    this.tone.lerp(this.why && this.open ? BAD : CREAM, 1 - Math.exp(-dt * 14)); for (const [, m] of this.paints.values()) { m.opacity = (this.faint || 0.72) * this.seen; m.color.copy(this.tone); m.emissive.copy(this.tone).multiplyScalar(m.map ? 0.5 : this.faint ? 0.02 : 0.16); }
    const u = this.floor.material.uniforms; u.uSeen.value = this.seen; u.uLines.value += ((this.open && !this.free ? 1 : 0) - u.uLines.value) * (1 - Math.exp(-dt * 10)); u.uTone.value.copy(this.tone);
    return stay || this.seen > 0.02;
  }

  // ---------- what is drawn ----------
  // Its own shapes and leaves in one pale color, lit like the rest. The first of the two only marks depth, so what is behind its own front does not show through.
  ghost(old) {
    const map = old.alphaTest ? old.map : null, key = map ? map.uuid : '';
    if (!this.paints.has(key)) { const o = { map, alphaTest: map ? 0.4 : 0, side: THREE.DoubleSide, transparent: true }; this.paints.set(key, [new THREE.MeshBasicMaterial({ ...o, colorWrite: false }), new THREE.MeshLambertMaterial({ ...o, opacity: 0, depthWrite: false })]); }
    return this.paints.get(key);
  }
  empty() { for (const o of [...this.group.children]) { o.traverse(q => { if (q.geometry && q.geometry.userData.own) q.geometry.dispose(); }); this.group.remove(o); } }
  model() { this.group.add(this.pale(PICTURE[this.recipe.key]())); }
  // A finished thing, drawn in the pale color.
  pale(t) {
    const g = this.view.props.build({ id: 't1', x: this.aim.x, z: this.aim.z, bedWet: 0, thatchWet: 0, rot: 0, ...t }), all = [];
    g.traverse(o => { if (o.isMesh || o.isSprite || o.isPoints) all.push(o); });
    for (const o of all) {
      if (!o.isMesh || (o.material.transparent && !o.material.alphaTest)) { o.parent.remove(o); continue; }          // no bare earth or flames yet
      const [deep, pale] = this.ghost(o.material); o.material = pale; o.castShadow = o.receiveShadow = false; o.renderOrder = 6;
      const d = new THREE.Mesh(o.geometry, deep); d.renderOrder = 5; o.add(d);
    }
    return g;
  }
  // It slides from square to square and swings round, instead of jumping.
  glide(dt) {
    const at = this.aim, w = this.game.world, u = this.floor.material.uniforms, k = 1 - Math.exp(-dt * 26);
    if (!this.now) { this.now = { x: at.x, z: at.z, rot: at.rot }; this.model(); }
    const n = this.now, far = Math.hypot(at.x - n.x, at.z - n.z) > 6; n.x += (at.x - n.x) * (far ? 1 : k); n.z += (at.z - n.z) * (far ? 1 : k); n.rot += (at.rot - n.rot) * k;
    this.group.position.set(n.x, w.height(n.x, n.z) + 0.02, n.z); this.group.rotation.y = n.rot;
    const b = boxAt(this.recipe.key, { ...at, ...n }); u.uBox.value.set(b.x, b.z, b.w, b.d); u.uTurn.value.set(Math.cos(b.rot), Math.sin(b.rot));
    this.lay(at.x, at.z); this.calm([at.x.toFixed(1), at.z.toFixed(1), (at.rot || 0).toFixed(1)].join());
  }
  // Where it would keep the wind off, as a soft pale patch on the ground behind it.
  breaks() { const t = PICTURE[this.recipe.key](); return [{ rot: 0, ...t, x: this.aim.x, z: this.aim.z, ...(this.aim.rot !== undefined ? { rot: this.aim.rot } : {}) }]; }
  calm(key) {
    if (this.calmed === key) return; this.calmed = key; const g = this.game, w = g.weather.at(g.t), geo = this.floor.geometry, a = geo.attributes.aCalm, p = geo.attributes.position, { x, z } = this.floor.position;
    const mine = w.wind < 1.2 ? [] : this.breaks().map(barrier).filter(b => b), all = mine.length ? [...barriers(g, x, z), ...mine] : [];
    for (let i = 0; i < a.count; i++) a.setX(i, mine.length ? 1 - passes(g, x + p.getX(i), z + p.getZ(i), w.from, { high: 1.1, list: all }) : 0);
    a.needsUpdate = true; this.floor.material.uniforms.uAir.value.set(Math.sin(w.from), Math.cos(w.from), mine.length ? 0.6 + w.wind * 0.3 : 0);
  }
  // The squares lie on the land around it.
  lay(x, z) {
    const w = this.game.world, cx = Math.round(x / CELL) * CELL, cz = Math.round(z / CELL) * CELL; if (this.laid === cx + ',' + cz) return; this.laid = cx + ',' + cz;
    const p = this.floor.geometry.attributes.position; this.floor.position.set(cx, 0, cz);
    for (let i = 0; i < p.count; i++) p.setY(i, w.height(cx + p.getX(i), cz + p.getZ(i)) + 0.05);
    p.needsUpdate = true;
  }
  makeFloor() {
    const n = HALF * 2 / CELL, geo = new THREE.PlaneGeometry(HALF * 2, HALF * 2, n, n).rotateX(-Math.PI / 2); geo.setAttribute('aCalm', new THREE.Float32BufferAttribute(geo.attributes.position.count, 1));
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
      uniforms: { uBox: { value: new THREE.Vector4() }, uTurn: { value: new THREE.Vector2(1, 0) }, uSeen: { value: 0 }, uLines: { value: 0 }, uTone: { value: CREAM.clone() }, uThrough: { value: 0 }, uTime: shared.uTime, uAir: { value: new THREE.Vector3(0, 1, 0) } },
      vertexShader: 'attribute float aCalm; varying float vCalm; varying vec2 vP; void main(){ vCalm = aCalm; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `varying float vCalm; varying vec2 vP; uniform vec4 uBox; uniform vec2 uTurn; uniform float uSeen, uLines, uThrough, uTime; uniform vec3 uTone, uAir;
        float lines(float size){ vec2 q = vP / size, w = fwidth(q), d = abs(fract(q - 0.5) - 0.5) / max(w, vec2(1e-5)); return 1.0 - smoothstep(0.4, 1.5, min(d.x, d.y)); }
        void main(){
          vec2 d = vP - uBox.xy, l = vec2(d.x * uTurn.x - d.y * uTurn.y, d.x * uTurn.y + d.y * uTurn.x), e = abs(l) - uBox.zw; float out_ = max(e.x, e.y), px = length(fwidth(vP)) * 0.75;
          float fade = 1.0 - smoothstep(1.2, ${(HALF - 0.4).toFixed(1)}, length(d)), inside = 1.0 - smoothstep(-px, px, out_), rim = 1.0 - smoothstep(px * 0.7, px * 2.2, abs(out_));
          float a = uLines * fade * (lines(${CELL.toFixed(1)}) * 0.12 + lines(${(CELL * 2).toFixed(1)}) * 0.10); a = max(a, max(inside * 0.13, rim * 0.75)); if (uThrough > 0.5) a = max(inside * 0.05, rim * 0.3);
          // The wind as thin strokes running over the ground. They thin out and stop where it would be calm.
          if (uThrough < 0.5 && uAir.z > 0.0) {
            float go = dot(vP, uAir.xy), over = dot(vP, vec2(-uAir.y, uAir.x)) + 0.05 * sin(go * 1.7), lane = floor(over / 0.42), h = fract(sin(lane * 12.9898) * 43758.5453), s = fract((go - uTime * uAir.z * (0.8 + 0.4 * h)) / 2.6 + h), w = max(fwidth(over), 0.012);
            float stroke = smoothstep(0.0, 0.3, s) * (1.0 - smoothstep(0.42, 0.5, s)) * (1.0 - smoothstep(w * 0.7, w * 2.0, abs(fract(over / 0.42) - 0.5) * 0.42)), round_ = 1.0 - smoothstep(3.6, 5.3, length(d));
            a = max(a, stroke * round_ * 0.62 * (1.0 - smoothstep(0.15, 0.62, vCalm))); a = max(a, smoothstep(0.25, 0.8, vCalm) * round_ * 0.10);
          }
          gl_FragColor = vec4(uTone, a * uSeen); }`,
    }));
    m.frustumCulled = false; m.renderOrder = 4;
    // Its edge shows faintly through bushes, so it is never lost.
    const rim = m.material.clone(); rim.uniforms = { ...m.material.uniforms, uThrough: { value: 1 } }; rim.depthTest = false; const over = new THREE.Mesh(geo, rim); over.frustumCulled = false; over.renderOrder = 4; m.add(over); return m;
  }
}
