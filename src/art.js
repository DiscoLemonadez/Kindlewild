// Loads the finished art: model files (.glb) and the pictures they share.
// Reads only what these models use: plain meshes, solid or cut-out, on simple nodes.
import * as THREE from 'three';

const MODELS = ['spruce_a', 'spruce_b', 'spruce_c', 'spruce_d', 'spruce_e'].flatMap(n => [n, n + '_far']).concat(
  'birch_a', 'birch_b', 'birch_c', 'dead_a', 'dead_b', 'log_mossy_a', 'log_mossy_b', 'log_dry', 'rock_a', 'rock_b', 'rock_c', 'rock_d', 'rock_e', 'blueberry_a', 'blueberry_b', 'alder_a', 'alder_b', 'berries_a', 'berries_b',
  'moss_patch', 'leaf_litter', 'fern_a', 'grass_a', 'grass_b', 'fireweed_a', 'mushroom_brown', 'sticks', 'axe', 'pot', 'bedroll', 'debris_hut', 'character');
const PICTURES = { foliage: 'foliage_early.png', bark_birch: 'bark_birch.jpg', bark_spruce: 'bark_spruce.jpg', wood_cut: 'wood_cut.jpg', wood_dead: 'wood_dead.jpg', rock: 'rock.jpg', moss: 'ground_moss.jpg', duff: 'ground_duff.jpg', gravel: 'ground_gravel.jpg' };
const ARRAYS = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };

function readGlb(buf) {
  const head = new DataView(buf), n = head.getUint32(12, true), j = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, n))), bin = 28 + n;
  const attr = i => {
    const a = j.accessors[i], v = j.bufferViews[a.bufferView], k = SIZE[a.type], T = ARRAYS[a.componentType], at = bin + (v.byteOffset || 0) + (a.byteOffset || 0);
    return new THREE.BufferAttribute(new T(buf.slice(at, at + a.count * k * T.BYTES_PER_ELEMENT)), k, !!a.normalized);
  };
  const nodes = j.nodes.map(d => {
    const o = { name: d.name, kids: d.children || [], at: d.translation || [0, 0, 0], parts: [] };
    o.matrix = new THREE.Matrix4().compose(new THREE.Vector3(...o.at), new THREE.Quaternion(...(d.rotation || [0, 0, 0, 1])), new THREE.Vector3(...(d.scale || [1, 1, 1])));
    if (d.mesh !== undefined) for (const p of j.meshes[d.mesh].primitives) {
      const g = new THREE.BufferGeometry(), A = p.attributes, m = j.materials[p.material];
      g.setAttribute('position', attr(A.POSITION)); g.setAttribute('normal', attr(A.NORMAL)); g.setAttribute('uv', attr(A.TEXCOORD_0)); g.setAttribute('color', attr(A.COLOR_0)); g.setIndex(attr(p.indices));
      o.parts.push({ geo: g, mat: m.name, tone: m.pbrMetallicRoughness.baseColorFactor || [1, 1, 1, 1] });
    }
    return o;
  });
  return { nodes, roots: j.scenes[j.scene || 0].nodes };
}
// One flat list of parts, with every node's position worked in.
function flatten({ nodes, roots }) {
  const out = [], walk = (i, parent) => { const n = nodes[i], m = parent.clone().multiply(n.matrix); for (const p of n.parts) out.push({ ...p, geo: p.geo.clone().applyMatrix4(m) }); n.kids.forEach(k => walk(k, m)); };
  roots.forEach(i => walk(i, new THREE.Matrix4()));
  return out;
}

// Join several placed copies into one model with one mesh per material.
// Each piece is [model name, { x, y, z, turn, size }].
export function combine(art, pieces) {
  const by = new Map();
  for (const [name, { x = 0, y = 0, z = 0, turn = 0, size = 1 } = {}] of pieces) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn), new THREE.Vector3(size, size, size));
    for (const p of art.models[name]) { if (!by.has(p.mat)) by.set(p.mat, { tone: p.tone, list: [] }); by.get(p.mat).list.push(p.geo.clone().applyMatrix4(m)); }
  }
  return [...by].map(([mat, { tone, list }]) => ({ mat, tone, geo: join(list) }));
}
function join(list) {
  if (list.length === 1) return list[0];
  const g = new THREE.BufferGeometry(), index = [];
  for (const k of ['position', 'normal', 'uv', 'color']) {
    const first = list[0].attributes[k], out = new first.array.constructor(list.reduce((s, q) => s + q.attributes[k].array.length, 0));
    let at = 0; for (const q of list) { out.set(q.attributes[k].array, at); at += q.attributes[k].array.length; }
    g.setAttribute(k, new THREE.BufferAttribute(out, first.itemSize, first.normalized));
  }
  let base = 0; for (const q of list) { for (const i of q.index.array) index.push(base + i); base += q.attributes.position.count; }
  g.setIndex(index);
  return g;
}

export async function loadArt(base, progress = () => {}) {
  const models = {}, tex = {}, all = MODELS.length + Object.keys(PICTURES).length;
  let done = 0, character;
  const stages = {};                                        // the hut's pieces, kept apart so it can be built up
  const tick = () => progress(++done / all);
  const model = async n => {
    const r = await fetch(`${base}${n}.glb`);
    if (!r.ok) throw new Error(`${n} did not load (${r.status})`);
    const g = readGlb(await r.arrayBuffer());
    if (n === 'character') character = g; else if (n === 'debris_hut') for (const d of g.nodes) stages[d.name] = d.parts.map(p => ({ ...p, geo: p.geo.clone().applyMatrix4(d.matrix) })); else models[n] = flatten(g);
    tick();
  };
  const picture = async ([k, file]) => {
    const t = await new THREE.TextureLoader().loadAsync(base + file);
    t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    if (k !== 'foliage') t.wrapS = t.wrapT = THREE.RepeatWrapping;
    tex[k] = t; tick();
  };
  await Promise.all([...MODELS.map(model), ...Object.entries(PICTURES).map(picture)]);
  return { models, tex, character, stages };
}
