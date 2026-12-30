// Draws the world live. The camera always looks down at the same tilt; the player can zoom, and turn it in eighths of a circle.
import { Visit } from './visit.js';
import { lying, onPlane, planeThing } from './pickup.js';
import { covering, roofedBy } from './roofing.js';
import { drawBlaze } from './blazeart.js';
import { logUnder, logTop } from './ford.js';
import { fromThing } from './layout.js';
import * as THREE from 'three';
import { STYLE } from './style.js';
import { noBerries } from './food.js';
import { Falls } from './falls.js';
import { TIMBER, CHUNK, KINDS, World, tall, wide } from './world.js';
import { rakedSpots, pulledSpots } from './clearing.js';
import { makeModels, shared, OPENINGS, TRODDEN } from './models.js';
import { axisOf, layTree, lies } from './fallen.js';
import { makeProps } from './props.js';
import { Person } from './person.js';
import { loadPerson } from './art.js';
import { personOf } from './people.js';
import { Select } from './select.js';
import { lightFigure, outlineThing, thingLine } from './figure.js';
import { look as lookOf, blend } from './looks.js';
import { Grade } from './grade.js';
import { painted, season, LAND, SNOW, whiten } from './paint.js';
import { aurora, makeSky, CURTAINS } from './aurora.js';
import { Steam, steamAt, spring, FLOES, ICE_OUT, PANS } from './steam.js';
import { Sight } from './sight.js';
import { Alive } from './alive.js';
import { Beasts } from './beasts.js';
import { quarry } from './hunt.js';
import { MarkMap } from './marks.js';
import { newSeason, treeTone, autumnBy, greenBy, breakup, pans, iceAt } from './season.js';
import * as T from './textures.js';
import { isRoof, under, bedSpot } from './shelter.js';
import './shadows.js';
import { shutIn } from './indoors.js';
import { roomAt, rooms, roofShare } from './rooms.js';
import { isOpen } from './windows.js';
import { lodgeKind } from './lodges.js';
import { rng, hash2, noise, clamp, lerp, smooth } from './rng.js';

// Half the width and height of the opening for each thing in camp, in metres, and how high its middle is.
const OPEN = { fire: [1.9, 1.6, 0.5], bed: [1.6, 1.2, 0.3], hut: [2.5, 2.0, 0.7], leanto: [2.6, 2.1, 0.8], tarp: [2.6, 2.0, 1], lodge: [3.0, 2.4, 0.9] };
// How far the snow is trampled round each part of a camp, in metres.
const TROD = { fire: 3.4, hut: 3.0, leanto: 3.0, tarp: 2.8, lodge: 3.8 };
const TILT = Math.PI / 4, YAW = Math.PI / 4;          // 45 degrees down, looking northwest to begin with
// A light near the horizon would throw endless shadows, so its height eases towards a floor instead of stopping at one.
const above = (alt, floor) => floor + Math.log(1 + Math.exp((alt - floor) * 14)) / 14;
export const ZOOM = { near: 15, start: 25, far: 54 };  // metres across the screen
const CELLS = 56;

const MIST = new THREE.Color(), GLOW = new THREE.Color(), CURTAIN = new THREE.Color(0x7fdca4), GREEN = new THREE.Color(0x3fd88a), ROSE = new THREE.Color(0xe08ac0), UNDER = new THREE.Color(0x1d5a48);
const SPOT = new THREE.Vector3(), PALE = new THREE.Color(0xffffff);
const FLAT = { cLeaf: 1, cMoss: 1, cPebble: 1, cTwig: 1, cShroom: 1 }, WILTS = { cWeed: 1, cCotton: 1, cFern: 1, cShroom: 1, cLily: 1, cLilyB: 1 }, c1 = o => o.fallen !== undefined;

// What covers the ground in one of the places: null leaves it to the ordinary forest, no kind means bare.
function placeCover(w, { burn, bog, rock, floor, reeds }, x, z, b, roll, size, N) {
  if (floor) return {};
  if (reeds && b < 1.6) {                  // lilies float in rafts off the shore, rushes stand in the shallows, and sedge crowds the edge
    const raft = N(7, 316), stand = N(6, 317);
    if (b < -1 && b > -5.5 && raft > 0.5) return roll < smooth(0.5, 0.62, raft) * 0.13 ? { kind: size > 0.8 ? 'cLilyB' : 'cLily', scale: 0.75 + size * 0.55, y: 0.015 } : {};
    if (b < 0.2) return b > -1.7 && stand > 0.5 && roll < smooth(0.5, 0.6, stand) * 0.30 ? { kind: 'cReed', scale: 0.75 + size * 0.45, y: 0 } : b > -0.35 && roll < 0.2 ? { kind: 'cSedge', scale: 0.7 + size * 0.5 } : {};
    return roll < 0.34 ? { kind: 'cSedge', scale: 0.65 + size * 0.55 } : {};
  }
  if (rock > 0.3) {
    const steep = w.slope(x, z); if (steep > 1.15) return roll < 0.09 ? { kind: ['cLedge', 'cLedgeB', 'cLedgeC'][Math.floor(roll * 33.3)], scale: 0.65 + size * 1.15, rot: Math.atan2(w.height(x - 1, z) - w.height(x + 1, z), w.height(x, z - 1) - w.height(x, z + 1)) + (roll * 11 - 0.5) * 0.9 } : {};
    if (roll > 0.955 && steep > 0.35) return { kind: 'cScree', scale: 0.8 + size * 0.8 };
  }
  if (burn > 0.45) {                       // fireweed in drifts, a little grass, and ash between
    if (roll < smooth(0.46, 0.66, N(6, 311)) * 0.26 * burn) return { kind: 'cWeed', scale: 0.75 + size * 0.6 };
    if (roll > 0.30 && roll < 0.30 + 0.09 * smooth(0.4, 0.7, N(4, 312))) return { kind: 'cGrass', scale: 0.55 + size * 0.45 };
    return roll > 0.985 ? { kind: 'cTwig', scale: 1 } : {};
  }
  if (bog > 0.45 && b > -0.3) {            // sedge at the pools, cotton grass in loose flocks, low red heath on the drier humps
    if (b < 0.7) return roll < 0.16 ? { kind: 'cSedge', scale: 0.6 + size * 0.5 } : {};
    if (roll < smooth(0.5, 0.7, N(6, 313)) * 0.12) return { kind: 'cCotton', scale: 0.75 + size * 0.55 };
    if (roll > 0.2 && roll < 0.2 + 0.10 * smooth(0.45, 0.65, N(5, 314))) return { kind: 'cSedge', scale: 0.5 + size * 0.4 };
    return roll > 0.4 && roll < 0.4 + 0.10 * smooth(0.52, 0.68, N(5, 315)) ? { kind: roll * 100 % 1 < 0.6 ? 'cRed' : 'cLow', scale: 0.5 + size * 0.3 } : {};
  }
  return null;
}

const BRUSH = { cBush: 1, cLow: 1, cRed: 1 };          // ground cover that counts as bushes
// Which way out of a room a wall faces.
const outward = (t, room) => { const nx = Math.sin(t.rot), nz = Math.cos(t.rot), k = (t.x - room.x) * nx + (t.z - room.z) * nz < 0 ? -1 : 1; return [nx * k, nz * k]; };
export class View {
  constructor(canvas, art) {
    this.art = art;
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, stencil: true, powerPreference: 'high-performance' });
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFShadowMap;
    this.r.toneMapping = THREE.ACESFilmicToneMapping;
    this.quality = 1;
    this.scene = new THREE.Scene(); this.scene.fog = new THREE.Fog(0xffffff, 90, 400);
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 260);
    this.back = new THREE.Vector3(); this.right = new THREE.Vector3(); this.up = new THREE.Vector3();
    this.face(YAW);
    this.zoom = this.zoomTo = ZOOM.start;
    this.farness = 0; this.reach = 0;                       // which tree models are shown, and how wide the shadow picture is
    this.sunDir = new THREE.Vector3(0.4, 0.8, 0.4);
    this.focus = new THREE.Vector3();
    this.slide = this.slideTo = 0; this.slid = new THREE.Vector3();      // how far he stands left of the middle while a screen is open, as a share of the width
    this.cursor = null; this.hover = null;                 // where the mouse points, and whether it is on a thing

    this.sun = new THREE.DirectionalLight(0xffffff, 3);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.05; this.sun.shadow.radius = 3.4;
    this.sky = new THREE.HemisphereLight(0xffffff, 0x444422, 1);
    this.lamp = new THREE.PointLight(0xfff2d8, 0, 13, 1.6);
    this.fires = [0, 1].map(() => new THREE.PointLight(STYLE.calm ? 0xff9c52 : 0xff8434, 0, 20, 1.0));
    this.scene.add(this.sun, this.sun.target, this.sky, this.lamp, ...this.fires);

    const M = this.M = makeModels(art);
    this.pools = {};
    for (const name in M) this.pools[name] = this.makePool(M[name], 64);
    this.noiseTex = T.softNoise(); this.puff = T.puff();
    this.marks = new MarkMap(); this.sunAt = { value: new THREE.Vector2(1, 0) };
    this.eyeAt = { value: new THREE.Vector3() }; this.fromAt = { value: new THREE.Vector2(1, 1) }; this.steam = new Steam(this.scene, this.noiseTex); this.groundMat = this.makeGround(); this.waterMat = this.makeWater();
    this.tiles = new Map();
    this.props = makeProps(this);
    this.thingMeshes = new Map();
    this.art = art; this.looks = {}; this.cast = { builder: new Person(this.scene, art, this.props, personOf('builder')) }; this.person = this.cast.builder;
    this.makeRain(); this.makeSnowfall(); this.makeSmoke(); this.makeHighlight();
    this.select = new Select(); this.grading = Grade.works(this.r) ? new Grade(this.r, this.noiseTex) : null; if (this.grading) this.grading.pick = this.select;      // without it, the plain picture is shown
    this.sight = new Sight(); this.alive = new Alive(this); this.beasts = new Beasts(this); this.visit = new Visit(this); this.time = 0;
    this.dome = makeSky(); this.scene.add(this.dome); this.eye = new THREE.PerspectiveCamera(62, 1, 0.3, 400); this.gaze = null;          // gaze: { yaw, pitch } while he is looking up at the sky
    this.falling = [];
    this.lastFill = null;
    this.size();
  }

  size() {
    const w = innerWidth, h = innerHeight;
    this.r.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75) * this.quality);
    this.r.setSize(w, h, false);
    if (this.grading) { const q = this.r.getDrawingBufferSize(new THREE.Vector2()); this.grading.size(q.x, q.y); }
    this.aspect = w / h;
  }

  // Point the camera. Everything that depends on the direction reads back, right and up.
  face(yaw) {
    this.yaw = this.yawTo = yaw; this.yawSpeed = 0; this.aimCamera();
  }
  aimCamera() {
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    this.back.set(s * Math.cos(TILT), Math.sin(TILT), c * Math.cos(TILT));
    this.right.set(c, 0, -s);
    this.up.crossVectors(this.back, this.right);
  }
  // Turn an eighth of a circle, 1 or -1. Presses add up.
  turn(dir) { this.yawTo += dir * Math.PI / 4; }
  glide(dt) {
    if (this.yaw === this.yawTo) return;
    const n = Math.max(1, Math.ceil(dt / 0.01)), h = dt / n, w = 8.5;
    for (let i = 0; i < n; i++) { this.yawSpeed += (w * w * (this.yawTo - this.yaw) - 2 * w * this.yawSpeed) * h; this.yaw += this.yawSpeed * h; }
    if (Math.abs(this.yawTo - this.yaw) < 2e-4 && Math.abs(this.yawSpeed) < 2e-3) {
      this.yawTo = this.yaw = Math.atan2(Math.sin(this.yawTo), Math.cos(this.yawTo)); this.yawSpeed = 0;
    }
    this.aimCamera();
  }

  // Fetches how someone looks, once. Nothing to wait for when it is already here.
  meet(id) {
    const who = personOf(id); if (!who.model || this.cast[who.id]) return null;
    return (this.looks[who.id] ||= loadPerson('assets/', who.model).then(builder => { this.cast[who.id] = new Person(this.scene, { ...this.art, builder }, this.props, who); this.cast[who.id].group.visible = false; }).catch(e => { delete this.looks[who.id]; throw e; }));
  }
  setGame(g) {
    { const next = this.cast[g.who.id] || this.cast.builder; if (next !== this.person) { this.person.group.visible = false; this.person = next; next.group.visible = true; } }          // someone who could not be fetched is drawn as the Builder
    this.face(YAW); this.sunAim = null; this.cursor = this.hover = null;
    for (const t of this.tiles.values()) this.dropTile(t);
    this.tiles.clear();
    for (const m of this.thingMeshes.values()) this.scene.remove(m.group);
    this.thingMeshes.clear();
    for (const f of this.falling) this.scene.remove(f.group);
    this.falling = [];
    this.g = g; if (this.falls) this.falls.dispose(); this.falls = new Falls(g.world, this.scene, this.noiseTex, season.uIce); this.year = null; this.thawed = new Map(); this.sight.forget(); this.alive.forget(); this.beasts.forget(); this.visit.forget(); g.shows = (x, z) => { const q = this.toScreen(x, this.groundAt(x, z), z); return q.x > innerWidth * 0.03 && q.x < innerWidth * (0.97 - 2 * this.slideTo) && q.y > innerHeight * 0.04 && q.y < innerHeight * 0.94; }; g.sees = this.grading ? (x, z) => this.sight.seen(x, z) : null; this.vista = 0; this.windShown = undefined;
    this.lastFill = null;
    this.focus.set(g.p.x, g.world.height(g.p.x, g.p.z), g.p.z); this.slide = this.slideTo = 0; this.slid.set(0, 0, 0);
    for (const t of g.things) this.syncThing(t);
    g.on((type, d) => {
      if (this.g !== g) return;
      if (type === 'thing' || type === 'unthing' || type === 'fell') { if (this.sight.list) this.sight.list.stale = true; }
      if (type === 'thing') this.syncThing(d);
      if (type === 'unthing') { const m = this.thingMeshes.get(d.id); if (m) { this.scene.remove(m.group); this.thingMeshes.delete(d.id); } }
      if (type === 'stripped' || type === 'cleared') this.lastFill = null;
      if (type === 'fell') { this.lastFill = null; if (d.t) this.startFall(d); }
    });
  }

  // ---------- instanced pools ----------
  makePool(parts, cap) {
    const shown = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1).setUsage(THREE.DynamicDrawUsage);
    const color = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3);
    const bare = parts.some(p => p.geo.attributes.aBough) && new THREE.InstancedBufferAttribute(new Float32Array(cap), 1);      // how many of the lowest branches each tree has lost
    const matrix = new THREE.InstancedBufferAttribute(new Float32Array(cap * 16), 16);
    const pool = { parts, cap, n: 0, bare, shown, color, matrix, objs: [], meshes: [] };
    for (const p of parts) {
      const geo = new THREE.BufferGeometry();
      for (const k in p.geo.attributes) geo.setAttribute(k, p.geo.attributes[k]);
      geo.setIndex(p.geo.index); geo.setAttribute('aShown', shown); if (p.geo.attributes.aBough) geo.setAttribute('aBare', bare);
      const m = new THREE.InstancedMesh(geo, p.mat, 1);
      m.instanceMatrix = matrix;
      if (!p.trunk) m.instanceColor = color;
      m.count = 0; m.frustumCulled = false; m.castShadow = !!p.shadow; m.receiveShadow = true; if (p.mat.userData.depth) m.customDepthMaterial = p.mat.userData.depth;
      this.scene.add(m); pool.meshes.push(m);
    }
    return pool;
  }
  growPool(name, need) {
    const old = this.pools[name];
    for (const m of old.meshes) { this.scene.remove(m); m.geometry.dispose(); m.dispose(); }
    return (this.pools[name] = this.makePool(old.parts, Math.ceil(need * 1.5)));
  }

  static place(o, y, sx = o.scale, sy = o.scale) {
    if (!o.m || o._y !== y) {
      const c = Math.cos(o.rot), s = Math.sin(o.rot);
      o.m = [c * sx, 0, -s * sx, 0, 0, sy, 0, 0, s * sx, 0, c * sx, 0, o.x, y, o.z, 1]; o._y = y;
    }
    return o.m;
  }

  // ---------- land ----------
  buildTile(cx, cz) {
    const w = this.g.world, n = CELLS, s = CHUNK / n, x0 = cx * CHUNK, z0 = cz * CHUNK, row = n + 3;
    const H = new Float32Array(row * row), B = new Float32Array(row * row), still = new Float32Array(row * row), thin = new Float32Array(row * row);
    for (let j = 0; j < row; j++) for (let i = 0; i < row; i++) {
      const x = x0 + (i - 1) * s, z = z0 + (j - 1) * s;
      const at = w.stream(x, z), d = at.d;
      H[j * row + i] = w.height(x, z, at); still[j * row + i] = at.still ? at.calm ?? -1 : 0;          // -1 on a pond, 1 out on the lake, falling to 0 where the river runs in
      thin[j * row + i] = at.still ? 0 : 0.06 * smooth(0.1, 1.9, -d) + 0.12 * (at.big || 0) * smooth(1.5, 5, -d);          // how much thinner its ice is here than at the bank, as in iceAt
      B[j * row + i] = d > 0 && d < 12 ? d * 1.4 / w.gravel(x, z, at.inside) : d;      // stretched, so the gravel is as wide as it is here
    }
    const pos = new Float32Array((n + 1) ** 2 * 3), nor = new Float32Array(pos.length), mix = new Float32Array((n + 1) ** 2 * 4), lie = new Float32Array((n + 1) ** 2 * 4), idx = [], places = w.places;
    const wet = [], calm = [], lean = [], wpos = [], widx = [];
    const lookup = new Int32Array((n + 1) ** 2).fill(-1);
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
      const k = j * (n + 1) + i, q = (j + 1) * row + i + 1, x = x0 + i * s, z = z0 + j * s;
      pos.set([x, H[q], z], k * 3);
      const nx = H[q - 1] - H[q + 1], nz = H[q - row] - H[q + row], l = Math.hypot(nx, 2 * s, nz);
      nor.set([nx / l, 2 * s / l, nz / l], k * 3);
      mix.set([w.open(x, z), w.damp(x, z), B[q], w.trail(x, z)], k * 4); if (places) { const q = places.ground(x, z); lie.set([q.burn, Math.max(q.bog, 0.85 * w.bogmoss(x, z)), w.range && H[(j + 1) * row + i + 1] > 24 && w.crest(x, z) > 0 ? 1 : q.rock, q.mud], k * 4); }
      if (i < n && j < n) { const a = k, b = k + 1, c = k + n + 2, d = k + n + 1; idx.push(a, d, b, b, d, c); }
    }
    // Water covers only the cells that are wet.
    const vert = (i, j) => { const k = j * (n + 1) + i; if (lookup[k] < 0) { lookup[k] = wpos.length / 3; wpos.push(x0 + i * s, 0, z0 + j * s); wet.push(-H[(j + 1) * row + i + 1]); calm.push(still[(j + 1) * row + i + 1]); lean.push(thin[(j + 1) * row + i + 1]); } return lookup[k]; };
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const q = (j + 1) * row + i + 1;
      if (Math.min(H[q], H[q + 1], H[q + row], H[q + row + 1]) < 0.02) { const a = vert(i, j), b = vert(i + 1, j), c = vert(i + 1, j + 1), d = vert(i, j + 1); widx.push(a, d, b, b, d, c); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('aMix', new THREE.BufferAttribute(mix, 4)); geo.setAttribute('aLie', new THREE.BufferAttribute(lie, 4)); geo.setAttribute('aLid', new THREE.BufferAttribute(this.lids(cx, cz), 1)); geo.setIndex(idx);
    const mesh = new THREE.Mesh(geo, this.groundMat); mesh.receiveShadow = true;
    const tile = { mesh, cx, cz, water: null, cover: this.groundCover(cx, cz) };
    this.scene.add(mesh);
    if (widx.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(wpos, 3)); g.setAttribute('aDepth', new THREE.Float32BufferAttribute(wet, 1)); g.setAttribute('aCalm', new THREE.Float32BufferAttribute(calm, 1));
      // How far across its stream each spot is, so that floes follow the bends, and how big a floe that stream can carry.
      const run = []; for (let i = 0; i < wpos.length; i += 3) { const X = wpos[i], Z = wpos[i + 2], k = calm[i / 3] ? null : w.nearest(X, Z); run.push(k === null ? 0 : X - w.riverCentre(k, Z), k !== null && w.isRiver(k, Z) ? 2.9 : 1.15, lean[i / 3]); } g.setAttribute('aRun', new THREE.Float32BufferAttribute(run, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(wpos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(widx);
      tile.water = new THREE.Mesh(g, this.waterMat); tile.water.receiveShadow = true; tile.water.renderOrder = 2;
      this.scene.add(tile.water); tile.steam = this.steam.over(g);
    }
    return tile;
  }
  // Where spruce boughs keep the snow off the ground, 0 to 1, at each corner of the land's grid. Trees over the border count too, so squares meet without a seam.
  lids(cx, cz) {
    const w = this.g.world, n = CELLS + 1, s = CHUNK / CELLS, out = new Float32Array(n * n);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const o of w.chunk(cx + i, cz + j).objects) {
      if (o.gone || o.kind !== 'spruce') continue;
      const R = wide(o) * 1.25, u = (o.x - cx * CHUNK) / s, v = (o.z - cz * CHUNK) / s, r = R / s; if (u < -r || v < -r || u > n + r || v > n + r) continue;
      for (let b = Math.max(0, Math.ceil(v - r)); b <= Math.min(n - 1, v + r); b++) for (let a = Math.max(0, Math.ceil(u - r)); a <= Math.min(n - 1, u + r); a++) { const k = 1 - smooth(0.35, 1, Math.hypot(a - u, b - v) / r); if (k > out[b * n + a]) out[b * n + a] = k; }
    }
    return out;
  }
  dropTile(t) { this.scene.remove(t.mesh); t.mesh.geometry.dispose(); if (t.water) { this.scene.remove(t.water); this.steam.drop(t.steam); t.water.geometry.dispose(); } }

  groundCover(cx, cz) {
    const w = this.g.world, r = rng(Math.floor(hash2(cx, cz, w.seed + 4242) * 4294967296)), out = [];
    // Low plants grow in drifts: each kind follows its own slow pattern, with loose edges and bare gaps between.
    for (let i = 0; i < 5600; i++) {
      const x = (cx + r()) * CHUNK, z = (cz + r()) * CHUNK, roll = r(), rot = r() * 6.28, size = r(), tint = r();
      const { d: b, inside } = w.stream(x, z);
      if (b < -0.35 && !(b > -5.5 && w.places && w.places.near(x, z).length && w.places.ground(x, z).reeds)) continue;
      const wide = b < 8 ? w.gravel(x, z, inside) : 0;
      if (w.range && w.crest(x, z) > 20) { const face = w.slope(x, z); if (face > 1.1) { if (roll < 0.10) out.push({ x, z, y: w.height(x, z), tint, kind: ['cLedge', 'cLedgeB', 'cLedgeC'][Math.floor(roll * 29.9)], scale: 0.7 + size * 1.3, rot: Math.atan2(w.height(x - 1, z) - w.height(x + 1, z), w.height(x, z - 1) - w.height(x, z + 1)) + (roll * 10 - 0.5) * 0.9 }); continue; } const y = w.height(x, z) + (noise(x / 11, z / 11, w.seed + 318) - 0.5) * 24; if (y > TIMBER - 6) { const thin = smooth(TIMBER + 48, TIMBER, y), at = { x, z, y: w.height(x, z) - 0.02, rot, tint }; if (roll > 0.988) out.push({ ...at, kind: 'cScree', scale: 0.7 + size * 1.1 }); else if (roll < 0.05 * thin) out.push({ ...at, kind: 'cGrass', scale: 0.45 + size * 0.35 }); else if (roll < 0.09 * thin && size > 0.4) out.push({ ...at, kind: 'cRed', scale: 0.4 + size * 0.2 }); else if (roll > 0.97) out.push({ ...at, kind: 'cPebble', scale: 0.8 + size * 0.7 }); continue; } }
      const open = w.open(x, z), trail = w.trail(x, z), N = (f, k) => noise(x / f, z / f, w.seed + k);
      const heath = N(5.5, 301), sedge = N(4, 302), berry = N(6.5, 303), fern = N(7, 304), bare = N(9, 305);
      let kind, scale = 0.55 + size * 0.75;
      const lies = w.places && w.places.near(x, z).length ? placeCover(w, w.places.ground(x, z), x, z, b, roll, size, N) : null;
      if (lies) { if (lies.kind) out.push({ x, z, y: w.height(x, z) - 0.02, rot, tint, ...lies }); continue; }
      const moss = w.bogmoss(x, z); if (moss > 0.15 && roll < moss * 0.8) { if (roll < moss * 0.34) out.push({ kind: roll < 0.03 ? 'cSedge' : 'cMoss', x, z, y: w.height(x, z) - 0.02, rot, scale: 0.8 + size * 0.9, tint }); continue; }
      if (b < 0.35 && sedge > 0.55 && roll < 0.5) { kind = 'cSedge'; scale *= 0.9; }                // tufts standing in the shallows
      else if (b < wide * 0.8) kind = roll < 0.2 ? 'cPebble' : roll < 0.2 + 0.25 * smooth(0.5, 0.75, sedge) ? 'cSedge' : roll > 0.985 ? 'cTwig' : null;
      else if (b < wide + 2 && roll < smooth(0.3, 0.7, sedge) * 0.55) { kind = 'cSedge'; scale *= 0.85; }
      else if (roll < 0.10 + (open * 0.62 + 0.12) * smooth(0.35, 0.65, sedge)) { kind = 'cGrass'; scale *= 0.75 + open * 0.35; }
      // low bushes: thick in the middle of a patch, smaller and looser at its rim, and mostly under the trees
      else if (roll < 0.95 && heath > 0.52 && r() < smooth(0.52, 0.66, heath) * (0.95 - open * 0.6)) { kind = N(9, 307) > 0.6 ? 'cRed' : roll > 0.86 ? 'cBush' : 'cLow'; scale = Math.max(0.6, scale * (0.62 + 0.6 * smooth(0.52, 0.72, heath))); }
      else if (berry > 0.6 && r() < smooth(0.58, 0.72, berry) * (0.75 - open * 0.5)) { kind = 'cLow'; scale = Math.max(0.55, scale * (0.6 + 0.5 * smooth(0.58, 0.75, berry))); }
      else if (fern > 0.6 && open < 0.5 && r() < 0.35) { kind = 'cFern'; scale *= 0.62; }
      else if (open > 0.4 && N(4, 306) > 0.74 && r() < 0.3) { kind = 'cWeed'; scale = 0.7 + size * 0.5; }
      else if (roll > 0.972) kind = 'cTwig';
      else if (roll > 0.955) kind = 'cLeaf';
      else if (roll > 0.95) kind = 'cShroom';
      else if (roll > 0.92 && w.damp(x, z) > 0.45) { kind = 'cMoss'; scale *= 1.3; }
      if (!kind || (bare > 0.66 && roll < 0.7)) continue;
      if (trail > 0.25 && kind !== 'cTwig' && kind !== 'cPebble') { if (r() < trail * 0.8) continue; scale *= 1 - trail * 0.45; }
      // Fewer, larger tufts, so the ground reads as calm patches.
      const keep = { cGrass: 0.5, cSedge: 0.55, cTwig: 0.4, cPebble: 0.5, cLeaf: 0.5, cLow: 0.8, cRed: 0.8 }[kind];
      if (keep) { if (hash2(i, cx * 31 + cz, 77) > keep) continue; scale *= 1.2; }
      out.push({ kind, x, z, y: w.height(x, z) - 0.02, rot, scale, tint });
    }
    // Under each birch and willow the leaves gather as they drop. gone: how bare the tree must be before this patch lies there.
    for (const o of w.chunk(cx, cz).objects) if (o.kind === 'birch' || o.kind === 'willow') { const birch = o.kind === 'birch'; for (let i = 0; i < (birch ? 16 : 4); i++) { const a = r() * 6.28, d = Math.sqrt(r()) * (birch ? 2.9 : 1.1), x = o.x + Math.cos(a) * d, z = o.z + Math.sin(a) * d; out.push({ kind: 'cLeaf', x, z, y: w.height(x, z) - 0.02, rot: r() * 6.28, scale: 0.7 + r() * 0.5, tint: r(), fallen: 0.08 + r() * 0.8 }); } }
    return out;
  }

  stream(force) {
    const w = this.g.world, pcx = this.focus.x / CHUNK - 0.5, pcz = this.focus.z / CHUNK - 0.5, reach = 2.05 + Math.max(0, this.zoom - 34) / 30;
    let best = null, bd = 1e9;
    for (let cx = Math.floor(pcx - reach); cx <= Math.ceil(pcx + reach); cx++) for (let cz = Math.floor(pcz - reach); cz <= Math.ceil(pcz + reach); cz++) {
      const d = Math.hypot(cx - pcx, cz - pcz);
      if (d > reach || this.tiles.has(cx + ',' + cz)) continue;
      if (force) { this.tiles.set(cx + ',' + cz, this.buildTile(cx, cz)); w.chunk(cx, cz); this.lastFill = null; }
      else if (d < bd) { bd = d; best = [cx, cz]; }
    }
    // The trees all round a square shade its snow, so they are worked out first, one lot in each picture.
    if (best && !force) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (!w.chunks.has((best[0] + i) + ',' + (best[1] + j))) { w.chunk(best[0] + i, best[1] + j); return; }
    if (best && !force) { this.tiles.set(best.join(), this.buildTile(...best)); w.chunk(...best); this.lastFill = null; if (this.sight.list) this.sight.list.stale = true; }
    for (const [k, t] of this.tiles) if (Math.hypot(t.cx - pcx, t.cz - pcz) > reach + 1.3) { this.dropTile(t); this.tiles.delete(k); }
    if (w.chunks.size > 220) for (const [k, c] of w.chunks) if (Math.hypot(c.cx - pcx, c.cz - pcz) > 5) w.chunks.delete(k);
  }

  // Near and far tree models change places slowly: the new one appears fully before the old one goes.
  shownAs(name) {
    const paired = this.pools[name + 'F'], f = this.farness;
    return name.endsWith('F') ? Math.min(1, f * 2) : paired ? Math.min(1, 2 - f * 2) : 1;
  }

  // Choose what is on or near the screen and hand it to the graphics card in one go per model.
  fill() {
    const f = this.focus, hw = this.zoom / 2, hh = hw / this.aspect, lists = {};
    this.shownTrees = [];
    const year = this.year || (this.seasons(0), this.year), under = smooth(0.03, 0.14, year.snow), bare = 1 - year.leaves, dead = 1 - year.bloom; this.filledAt = { ...year };
    // A low sun throws long shadows, so trees outside the picture still count if their shadow falls into it.
    const q = this.sunDir, flat = Math.hypot(q.x, q.z) || 1, reach = Math.min(6, flat / q.y), sx = -q.x / flat * reach, sz = -q.z / flat * reach;
    const cleared = this.g.things.filter(t => t.type !== 'stump').map(t => { const at = bedSpot(t); return [at.x, at.z, t.stack ? 1.05 : { fire: 0.95, hut: 1.45, tarp: 1.3, leanto: 1.3, bed: 1.1, pit: 0.8, blaze: 0.01, trap: 0.3, pile: 0.6, pack: 0.45, trunk: 0.4, post: 0.35, carcass: 1.3, slab: 0.8 }[t.type] || (lodgeKind(t) ? lodgeKind(t).size[0] / 4 + 0.15 : 0.5)]; }).filter(k => k).concat(rakedSpots(this.g), this.g.things.filter(t => t.type === 'roof').flatMap(t => Array.from({ length: t.w * t.d }, (_, i) => [t.x - t.w / 2 + 0.5 + i % t.w, t.z - t.d / 2 + 0.5 + Math.floor(i / t.w), 0.85]))), pulled = pulledSpots(this.g);
    const slack = hw * 0.06;                                // enough for the camera to turn a little before the next fill
    const see = (x, y, z, tall, wide, margin) => {
      const dx = x - f.x, dy = y - f.y, dz = z - f.z;
      const u = dx * this.right.x + dz * this.right.z, v = dx * this.up.x + dy * this.up.y + dz * this.up.z;
      return Math.abs(u) < hw + wide + margin + slack && v < hh + margin + slack + 1 && v + tall * Math.cos(TILT) > -hh - margin - slack;
    };
    for (const t of this.tiles.values()) {
      for (const o of this.g.world.chunk(t.cx, t.cz).objects) {
        if (o.gone) continue;
        const K = KINDS[o.kind];
        if (!see(o.x, o.y, o.z, tall(o), wide(o), K.tree ? 5 : 2) && !(K.tree && [0.2, 0.4, 0.6, 0.8, 1].some(k => see(o.x + sx * tall(o) * k, o.y, o.z + sz * tall(o) * k, 0, wide(o), 5)))) continue;
        const name = o.kind + o.variant, paired = this.pools[name + 'F'];
        if (!paired || this.farness < 1) (lists[name] = lists[name] || []).push(o);
        if (paired) (lists[name + 'F'] = lists[name + 'F'] || []).push(o);        // casts the shadow at every zoom, so shadows never change shape
        if (K.tree) this.shownTrees.push(o);
      }
      const thin = this.quality > 0.55 ? 1 : 3;               // slower computers get a third of the ground plants
      for (let i = 0; i < t.cover.length; i += thin) { const c = t.cover[i]; if (see(c.x, c.y, c.z, 1, 0.5, 1.2) && !cleared.some(k => Math.abs(c.x - k[0]) < k[2] && Math.hypot(c.x - k[0], c.z - k[1]) < k[2])) { if (c.kind !== 'cPebble' && c.kind !== 'cTwig' && this.g.marks.wear(c.x, c.z) > 0.34 + 0.4 * c.tint) continue; if (pulled.length && BRUSH[c.kind] && pulled.some(k => Math.hypot(c.x - k[0], c.z - k[1]) < k[2])) continue; if (c.fallen && c.fallen > 1 - year.leaves) continue; if (under > 0.97 && FLAT[c.kind]) continue; if (WILTS[c.kind] && (1 - dead) * 1.6 <= c.tint * 0.6) continue; (lists[c.kind] = lists[c.kind] || []).push(c); } }
    }
    const autumn = autumnBy(this.g.t), green = greenBy(this.g.t), old = 1 - green, turned = bare * old;              // leaves go gold on their way down, and come out green
    for (const name in this.pools) {
      const list = lists[name] || [];
      let p = this.pools[name];
      if (list.length > p.cap) p = this.growPool(name, list.length);
      p.objs = list; p.n = list.length;
      list.forEach((o, i) => {
        const squash = o.kind === 'rock' ? o.scale * 0.8 : o.scale;
        p.matrix.array.set(View.place(o, o.y, squash), i * 16);
        const k = 0.8 + o.tint * 0.4;
        let r = k, g = k, b = k;
        if (o.kind === 'birch' || o.kind === 'spruce' || o.kind === 'sapling') [r, g, b] = treeTone(o, this.g.t, 1 - bare);
        else if (o.kind === 'cLow') { r = k * lerp(0.72, 0.95, o.tint); g = k * 1.04; b = k * 0.8; }
        else if (o.kind === 'cRed') { const y = clamp(o.tint * 0.8 * old + autumn, 0, 1); r = k * lerp(0.92, 1.3, y); g = k * lerp(0.86, 0.60, y); b = k * 0.66; }
        else if (o.kind === 'dwarf') { const y = o.tint; const deep = old; r = lerp(1, lerp(1.05, 2.4, y * y), deep); g = lerp(1, lerp(1.05, 0.62, y), deep); b = lerp(1, 0.6, deep); }
        else if (o.kind === 'blueberry') { r = k * (0.85 + autumn); }
        else if (o.kind === 'cGrass' || o.kind === 'cSedge' || o.kind === 'cReed') { r = k * lerp(0.85, 1.12, o.tint); g = k; b = k * 0.75; }
        let here = this.shownAs(name);
        // The year turns: birches go gold before they drop, bushes yellow, grass to straw, and flowers and ferns brown and are gone.
        if (turned > 0) { if (o.kind === 'willow' || o.kind === 'blueberry' || o.kind === 'cBush') { const y = Math.min(1, turned * 2.2) * (0.6 + 0.4 * o.tint); r = lerp(r, k * 2.2, y); g = lerp(g, k * 1.2, y); b = lerp(b, k * 0.5, y); } else if (o.kind === 'cLow' || o.kind === 'cRed' || o.kind === 'dwarf') { r = lerp(r, k * 1.05, turned); g = lerp(g, k * 0.72, turned); b = lerp(b, k * 0.62, turned); } }
        if (dead > 0) { if (o.kind === 'cGrass' || o.kind === 'cSedge' || o.kind === 'cReed') { r = lerp(r, k * 1.75, dead); g = lerp(g, k * 1.08, dead); b = lerp(b, k * 0.95, dead); } else if (WILTS[o.kind]) { const y = Math.min(1, dead * 1.8); r = lerp(r, k * 1.7, y); g = lerp(g, k * 0.85, y); b = lerp(b, k * 0.6, y); here *= clamp((1 - dead) * 1.6 - o.tint * 0.6, 0, 1); } }
        if (under > 0 && FLAT[o.kind]) here *= 1 - under;                    // flat things go under the snow
        if (c1(o)) here *= clamp((bare - o.fallen) / 0.08, 0, 1);
        p.color.setXYZ(i, r, g, b);
        if (p.bare) p.bare.array[i] = World.stripped(o);
        p.shown.array[i] = here;
      });
      p.matrix.needsUpdate = p.color.needsUpdate = p.shown.needsUpdate = true;
      if (p.bare) p.bare.needsUpdate = true;
      p.parts.forEach((part, i) => { p.meshes[i].count = part.berries ? 0 : p.n; });
      // Bushes that have been picked lose their berries.
      const bi = p.parts.findIndex(q => q.berries);
      if (bi >= 0) { const none = o => noBerries(this.g, o); list.sort((a, b) => none(a) - none(b)); list.forEach((o, i) => p.matrix.array.set(View.place(o, o.y), i * 16)); p.meshes[bi].count = list.filter(o => !none(o)).length; }
    }
    this.lastFill = { x: f.x, z: f.z, zoom: this.zoom, yaw: this.yaw, sun: this.sunDir.clone() };
  }

  // What no branch may hide: him first, then what he has just noticed or hunts, what the mouse is on, and the fires and shelters of the camp he is in.
  // Each opening grows and closes slowly. The rest of every tree stays whole.
  partTrees(dt) {
    const g = this.g, p = this.person.group.position, ground = (x, z) => g.world.height(x, z), want = [['him', p.x, p.y + 0.9, p.z, 1.25, 1.45]];
    const a = (g.glance && g.glance.a) || quarry(g); if (a) want.push(['beast', a.x, ground(a.x, a.z) + (a.up || 0) + 0.4, a.z, 1.1, 0.9]);
    const on = this.pointed && this.pointed.group && this.pointed.group.position; if (on) want.push([this.pointed.id, on.x, on.y + 0.4, on.z, 1.2, 1.1]);
    const made = g.things.filter(m => m.id !== (on && this.pointed.id) && OPEN[m.type] && Math.hypot(m.x - p.x, m.z - p.z) < 20).sort((m, n) => Math.hypot(m.x - p.x, m.z - p.z) - Math.hypot(n.x - p.x, n.z - p.z));
    // A built room is one opening, wide enough for its walls and roof.
    for (const r of rooms(g)) if (!r.lodge && r.tiles && Math.hypot(r.x - p.x, r.z - p.z) < 20) { const big = Math.max(r.w, r.d); want.push([`room${r.x0},${r.z0}`, r.x, ground(r.x, r.z) + 1.1, r.z, big * 0.7 + 0.8, big * 0.5 + 1.3]); }
    for (const m of made) want.push([m.id, m.x, m.y + OPEN[m.type][2], m.z, OPEN[m.type][0], OPEN[m.type][1]]);
    const spots = this.openings ||= Array.from({ length: OPENINGS }, () => ({ id: null, size: 0 })), wanted = new Set(want.slice(0, OPENINGS).map(k => k[0]));
    for (const k of want.slice(0, OPENINGS)) {
      const s = spots.find(q => q.id === k[0]) || spots.find(q => !q.size); if (!s) continue;           // full: it waits until one has closed
      s.id = k[0]; s.at = k;
    }
    const { uOpen, uOpenSize, uBack, uRight, uUp } = shared;
    uBack.value.copy(this.back); uRight.value.copy(this.right); uUp.value.copy(this.up);
    spots.forEach((s, i) => {
      if (s.id === null) return;
      const to = wanted.has(s.id) ? 1 : 0; s.size += Math.sign(to - s.size) * Math.min(Math.abs(to - s.size), dt / 0.7);
      const k = s.size * s.size * (3 - 2 * s.size); uOpen.value[i].set(s.at[1], s.at[2], s.at[3]); uOpenSize.value[i].set(s.at[4] * k, s.at[5] * k);
      if (!s.size) s.id = null;
    });
  }
  // Is the mouse looking through one of those openings, past this tree?
  through(o, px, py) {
    const m = innerWidth / this.zoom;
    return (this.openings || []).some(s => {
      if (!s.size || (o.x - s.at[1]) * this.back.x + (o.z - s.at[3]) * this.back.z < 0) return false;
      const c = this.toScreen(s.at[1], s.at[2], s.at[3]); return Math.hypot((px - c.x) / (s.at[4] * s.size * m), (py - c.y) / (s.at[5] * s.size * m)) < 1;
    });
  }
  // Near and far models change places slowly.
  swapTrees() {
    for (const name in this.pools) {
      const pool = this.pools[name];
      if (!pool.n || !KINDS[name.replace(/\dF?$/, '')]?.tree) continue;
      const as = this.shownAs(name); if (pool.shown.array[0] === as && pool.shown.array[pool.n - 1] === as) continue;
      pool.shown.array.fill(as, 0, pool.n); pool.shown.needsUpdate = true;
    }
  }

  // ---------- things the player makes ----------
  syncThing(t) {
    const old = this.thingMeshes.get(t.id);
    if (old) { this.scene.remove(old.group); old.group.traverse(o => { if (o.geometry && o.geometry.userData.own) o.geometry.dispose(); }); }
    const group = this.props.build(t); this.snowy(group, t);
    outlineThing(group);
    group.position.set(t.x, t.type === 'icehole' ? 0 : this.g.world.height(t.x, t.z), t.z);
    this.scene.add(group);
    const hidden = this.falling.some(f => f.id === t.id);
    group.visible = !hidden;
    if (!old) this.lastFill = null;                       // tidy away the plants underneath
    this.thingMeshes.set(t.id, { group, t });
  }
  // Snow may lie on what stands in the open, not on what is under a roof or in his hands.
  snowy(group, t) {
    const shut = t.type !== 'roof' && t.type !== 'wall' && t.type !== 'slab' && t.type !== 'lodge' && roomAt(this.g, t.x, t.z);
    if (t.bare || t.type === 'pack' || (shut && roofShare(shut.roof) >= 1) || (t.type !== 'slab' && t.type !== 'wall' && t.type !== 'roof' && roofedBy(this.g, t.x, t.z)) || (!isRoof(t) && t.type !== 'hut' && this.g.things.some(q => q !== t && isRoof(q) && under(q, t.x, t.z)))) return;
    // On a wall it lies only along the top.
    let top = -1e9; if (t.type === 'wall') group.traverse(o => { if (o.isMesh) { o.geometry.computeBoundingBox(); top = Math.max(top, o.geometry.boundingBox.max.y); } });
    const lies = g => { const n = g.attributes.position, a = new Uint8Array(n.count).fill(t.type === 'roof' || t.type === 'slab' || lodgeKind(t) ? 2 : 1); if (t.type === 'wall') for (let i = 0; i < n.count; i++) a[i] = n.getY(i) > top - 0.13 ? 2 : 0; return a; };
    group.traverse(o => { const g = o.geometry; if (o.isMesh && g && !g.attributes.aSnow && (g.userData.own || g.drawRange.count !== Infinity)) g.setAttribute('aSnow', new THREE.BufferAttribute(lies(g), 1)); });
  }
  startFall({ o, t }) {
    const tree = layTree(this.M[o.kind + o.variant], t, true); if (!tree) return;
    const pivot = new THREE.Group(), end = lies(this.g.world, t);
    pivot.add(tree); pivot.position.set(o.x, o.y, o.z);
    this.scene.add(pivot);
    const hide = this.thingMeshes.get(t.id); if (hide) hide.group.visible = false;
    this.falling.push({ id: t.id, group: pivot, axis: axisOf(t), a: 0.02, v: 0.05, stop: Math.min(1.75, end.over), at: [o.x, o.y, o.z], out: [Math.sin(t.rot) * end.out, end.up, Math.cos(t.rot) * end.out], parts: tree.children });
  }

  // ---------- materials ----------
  makeGround() {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.95 });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, shared, { uMoss: { value: this.art.tex.moss }, uDuff: { value: this.art.tex.duff }, uGravel: { value: this.art.tex.gravel }, uNoise: { value: this.noiseTex }, uMarks: { value: this.marks.tex }, uSunAt: this.sunAt });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aMix; attribute vec4 aLie; varying vec4 vLie; varying float vSteep; attribute float aLid; varying vec4 vMix; varying vec3 vW; varying float vLid;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMix = aMix; vLie = aLie; vSteep = length(normal.xz) / max(normal.y, 0.05); vW = position; vLid = aLid; vLand = vec4(position, 0.0);').replace('void main() {', 'varying vec4 vLand;\nvoid main() {');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\n#define MARKS ${this.marks.scale.toFixed(8)}\nvarying vec4 vMix, vLie; varying vec3 vW; uniform sampler2D uMoss, uDuff, uGravel, uNoise, uMarks; uniform vec4 uTrod[${TRODDEN}]; uniform float uWet, uRain, uTime; uniform vec3 uSky; float gRough, gPool; varying float vLid, vSteep; uniform float uLeaves, uBloom; uniform vec2 uSunAt; ${LAND}
          vec2 hash22(vec2 p){ return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5); }
          // One brush stroke in each cell of a grid: x is how much of it covers this point, y a number of its own.
          vec2 stroke(vec2 w, float turn, float grid, vec2 half_, float swing, float way){ vec2 p = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * w * grid, at = floor(p), h = hash22(at), f = fract(p) - 0.5 - (h - 0.5) * 0.44; float a = (h.x - 0.5) * swing + way, aa = length(fwidth(p)) * 0.6;
            f = mat2(cos(a), -sin(a), sin(a), cos(a)) * f; f.x += f.y * f.y * (h.y - 0.5) * 1.6; float w2 = half_.x * (half_.x < 0.2 ? 1.0 - smoothstep(-half_.y, half_.y, f.y) * 0.85 : sqrt(max(0.0, 1.0 - f.y * f.y / (half_.y * half_.y))) * (0.35 + 0.8 * h.x) * (1.0 + 0.5 * sin(f.y * 17.0 + h.y * 40.0)));   // blades come to a point, pads of moss are round
           
            return vec2((1.0 - smoothstep(w2 - aa, w2 + aa, abs(f.x))) * (1.0 - smoothstep(half_.y - aa, half_.y + aa, abs(f.y))) * (1.0 - smoothstep(0.5, 1.3, aa * 4.0)), h.y); }`)
        .replace('#include <color_fragment>', `
          // Broad painted patches: a few flat colours that meet in soft, uneven edges.
          vec4 big = texture2D(uNoise, vW.xz * 0.021), mid = texture2D(uNoise, vW.zx * 0.060 + 0.3), fine = texture2D(uNoise, vW.xz * 0.19 + 0.6);
          vec4 grit = texture2D(uNoise, mat2(0.8, -0.6, 0.6, 0.8) * vW.xz * 0.62); float crisp = 0.010 + length(fwidth(vW.xz)) * 0.12;
          float edge = (fine.r - 0.5) * 0.16 + (grit.g - 0.5) * 0.09, open = vMix.x, bank = vMix.z + (mid.g - 0.5) * 1.1 + edge * 2.0;
          vec3 needles = mix(vec3(0.062, 0.052, 0.029), vec3(0.082, 0.068, 0.038), smoothstep(0.47, 0.53, mid.b + edge));
          vec3 mossy = mix(vec3(0.052, 0.072, 0.026), vec3(0.068, 0.090, 0.032), smoothstep(0.46, 0.54, mid.a + edge));
          vec3 turf = mix(vec3(0.086, 0.106, 0.034), vec3(0.116, 0.130, 0.044), smoothstep(0.47, 0.55, mid.g + edge));
          // As the green goes out of the year the moss dulls and the turf turns to straw.
          mossy = mix(mossy, vec3(0.072, 0.066, 0.034), (1.0 - uBloom) * 0.55); turf = mix(turf, mix(vec3(0.112, 0.092, 0.050), vec3(0.150, 0.122, 0.066), smoothstep(0.47, 0.55, mid.g + edge)), (1.0 - uBloom) * 0.85);
          float mossAt = mid.r * 0.68 + big.r * 0.24 + vMix.y * 0.22 + edge * 0.7 - 0.50, moss = smoothstep(-crisp, crisp, mossAt);
          float way = (big.a - 0.5) * 3.0;
          // Needles: thin, dry strokes lying every way. Moss: small soft pads, lit above and dark below.
          { vec2 a = stroke(vW.xz, 0.4, 3.7, vec2(0.050, 0.40), 6.0, 0.0), b = stroke(vW.xz + 3.7, 1.9, 4.6, vec2(0.050, 0.38), 6.0, 0.0); needles = mix(needles, mix(vec3(0.040, 0.031, 0.018), vec3(0.150, 0.108, 0.056), step(0.45, a.y)), a.x * ${(0.62 * (1 - 0.55 * STYLE.smooth)).toFixed(2)}); needles = mix(needles, mix(vec3(0.112, 0.080, 0.042), vec3(0.046, 0.036, 0.021), step(0.5, b.y)), b.x * ${(0.60 * (1 - 0.55 * STYLE.smooth)).toFixed(2)}); }
          { vec2 a = stroke(vW.xz, 0.9, 3.6, vec2(0.30, 0.34), 6.0, way), b = stroke(vW.xz + vec2(0.05, 0.07), 0.9, 3.6, vec2(0.30, 0.34), 6.0, way); mossy = mix(mossy, vec3(0.040, 0.058, 0.022), b.x * ${(0.36 * (1 - 0.7 * STYLE.smooth)).toFixed(2)} * step(0.35, b.y)); mossy = mix(mossy, vec3(0.084, 0.110, 0.038), a.x * ${(0.42 * (1 - 0.7 * STYLE.smooth)).toFixed(2)} * step(0.35, a.y)); }
          // Turf: short blades leaning one way, some in shade and some in light. They also break up the edge of each patch.
          vec2 bladeA = stroke(vW.xz, 0.9, 2.7, vec2(0.075, 0.44), 1.3, way), bladeB = stroke(vW.xz + 1.3, 1.3, 3.3, vec2(0.075, 0.44), 1.3, way);
          turf = mix(turf, turf * 0.70, bladeB.x * ${(0.7 * (1 - 0.8 * STYLE.smooth)).toFixed(2)} * step(0.2, bladeB.y)); turf = mix(turf, turf * vec3(1.38, 1.32, 1.22), bladeA.x * ${(0.65 * (1 - 0.8 * STYLE.smooth)).toFixed(2)} * step(0.35, bladeA.y));
          mossAt += (max(bladeA.x, bladeB.x) - 0.4) * ${(0.022 * (1 - 0.7 * STYLE.smooth)).toFixed(4)}; moss = smoothstep(-crisp, crisp, mossAt);
          vec3 c = mix(needles, mossy, moss); c *= 1.0 - 0.24 * (1.0 - moss) * smoothstep(-0.045, 0.0, mossAt); c *= 1.0 + 0.16 * moss * (1.0 - smoothstep(0.0, 0.022, mossAt));
          float turfAt = (big.g * 0.45 + mid.b * 0.55 + edge * 0.7 - 0.495) - 0.12 * (1.0 - smoothstep(0.1, 0.5, open)) + (max(bladeA.x, bladeB.x) - 0.4) * ${(0.030 * (1 - 0.7 * STYLE.smooth)).toFixed(4)}, grassy = smoothstep(-crisp, crisp, turfAt);
          c *= 1.0 - 0.20 * (1.0 - grassy) * smoothstep(-0.05, 0.0, turfAt); c = mix(c, turf, grassy); c *= 1.0 + 0.14 * grassy * (1.0 - smoothstep(0.0, 0.022, turfAt));
          float crag = 0.0;
          if (vLie.x > 0.001) {                                                                     // an old burn: black duff and pale ash, with green coming back in pads
            float at = vLie.x + edge * 1.6 + (mid.r - 0.5) * 0.7, on = smoothstep(0.42 - crisp, 0.42 + crisp * 4.0, at), pale = smoothstep(0.50, 0.58, mid.a * 0.6 + fine.b * 0.4), back = smoothstep(-crisp, crisp, mid.b * 0.6 + big.r * 0.4 + edge - 0.55);
            vec3 ash = mix(vec3(0.027, 0.024, 0.020), vec3(0.052, 0.047, 0.039), pale); vec2 a = stroke(vW.xz, 1.1, 3.4, vec2(0.050, 0.40), 6.0, 0.0); ash = mix(ash, mix(vec3(0.014, 0.012, 0.011), vec3(0.092, 0.084, 0.070), step(0.55, a.y)), a.x * 0.65);
            c = mix(c, mix(ash, mix(mossy, turf, 0.5) * 0.92, back * 0.85), on); }
          if (vLie.y > 0.001) {                                                                     // peat moss: wine red, ochre and wet green cushions
            float at = vLie.y + edge * 1.6 + (mid.r - 0.5) * 0.6, on = smoothstep(0.42 - crisp, 0.42 + crisp * 4.0, at), hue = mid.b * 0.6 + fine.r * 0.4 + edge * 0.6;
            vec3 peat = mix(vec3(0.074, 0.088, 0.026), vec3(0.118, 0.102, 0.034), smoothstep(0.45, 0.50, hue)); peat = mix(peat, vec3(0.100, 0.050, 0.030), smoothstep(0.550, 0.585, hue)); vec2 a = stroke(vW.xz, 0.9, 3.0, vec2(0.34, 0.36), 6.0, way), d = stroke(vW.xz + vec2(0.06, 0.08), 0.9, 3.0, vec2(0.34, 0.36), 6.0, way);
            peat = mix(peat, peat * 0.62, d.x * 0.5 * step(0.3, d.y)); peat = mix(peat, peat * 1.30, a.x * 0.5 * step(0.3, a.y)); peat *= 1.0 - 0.45 * (1.0 - smoothstep(0.0, 1.4, bank)); peat = mix(peat, vec3(0.088, 0.064, 0.034), (1.0 - uBloom) * 0.45); c = mix(c, peat, on); }
          if (vLie.z > 0.001) {                                                                     // bare rock where it is too steep to hold soil: level beds, cracked across, moss on the lips
            crag = smoothstep(0.0, 0.10, vSteep - 1.02 + edge * 2.2 + (mid.g - 0.5) * 0.7) * smoothstep(0.15, 0.45, vLie.z);
            float lay = vW.y * 1.15 + 0.42 * sin(vW.y * 2.9 + 1.7) + (mid.r - 0.5) * 2.6 + (fine.g - 0.5) * 0.7 + (grit.r - 0.5) * 0.22, bed = floor(lay), f = fract(lay); vec2 h = hash22(vec2(bed, 3.0)); float across = (vW.x - vW.z) * (0.16 + 0.22 * h.y) + h.x * 9.0 + (fine.b - 0.5) * 0.55 + (mid.a - 0.5) * 1.4 + f * (h.x - 0.5) * 0.5, g = fract(across); vec2 h2 = hash22(vec2(bed, floor(across)));
            vec3 stone = mix(vec3(0.086, 0.090, 0.081), vec3(0.124, 0.127, 0.113), clamp(h2.x * 0.5 + 0.9 * smoothstep(0.42, 0.56, fine.b * 0.5 + mid.g * 0.5) - 0.2, 0.0, 1.0)); stone = mix(stone, stone * 0.72, smoothstep(0.55, 0.60, grit.b * 0.5 + fine.r * 0.5));
            stone *= 1.0 + 0.22 * smoothstep(0.80, 0.88, f); stone = mix(stone, vec3(0.034, 0.033, 0.028), max((1.0 - smoothstep(0.03 + 0.07 * h2.y, 0.07 + 0.09 * h2.y, f)) * step(0.22, h2.x), (1.0 - smoothstep(0.010, 0.026, g)) * step(0.45, h.x)) * 0.8);
            stone = mix(stone, mossy, smoothstep(0.56, 0.62, fine.a * 0.5 + mid.a * 0.5 + 0.10 * smoothstep(0.7, 0.95, f)) * 0.7); c = mix(c, stone, crag); }
          // Above the last trees: grey stones and lichen, thin brown turf between them, and old snow that lies all summer in the high hollows.
          float alp = smoothstep(47.0, 70.0, vW.y + (mid.r - 0.5) * 30.0 + (big.g - 0.5) * 22.0 + edge * 12.0) * step(0.5, vLie.z), firn = 0.0;
          if (alp > 0.001) {
            // Loose rock of every size, broken by frost: two layers of stones that lie apart, over grit, and lichen that keeps to patches.
            float gone = smoothstep(62.0, 104.0, vW.y + (big.r - 0.5) * 40.0), stones = smoothstep(0.62 - gone * 0.34, 0.68 - gone * 0.34, mid.b * 0.5 + fine.g * 0.5 + 0.12 * vSteep);
            vec3 rubble = mix(vec3(0.092, 0.093, 0.086), vec3(0.136, 0.134, 0.120), smoothstep(0.40, 0.60, mid.g * 0.5 + fine.b * 0.5)); rubble *= 0.86 + 0.28 * smoothstep(0.40, 0.60, grit.r * 0.6 + fine.a * 0.4);
            rubble = mix(rubble, vec3(0.104, 0.110, 0.060), 0.55 * smoothstep(0.56, 0.62, big.g * 0.4 + mid.a * 0.4 + fine.r * 0.2));
            for (int n = 0; n < 2; n++) { float big2 = n == 0 ? 2.3 : 0.85; vec2 q = mat2(0.8, -0.6, 0.6, 0.8) * (vW.xz + (fine.rg - 0.5) * 0.5) * big2 * vec2(1.0, 1.25) + float(n) * 5.3, cell = floor(q), f = fract(q); float d1 = 9.0, d2 = 9.0; vec2 id = vec2(0.0), to = vec2(0.0);
              for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(i, j), h = fract(sin(vec2(dot(cell + g, vec2(127.1, 311.7)), dot(cell + g, vec2(269.5, 183.3)))) * 43758.5), v = g + h - f; float d = length(v); if (d < d1) { d2 = d1; d1 = d; id = h; to = v; } else d2 = min(d2, d); }
              float room = d2 - d1, soft = length(fwidth(q)) * 0.8 + 0.02, there = step(n == 0 ? 0.45 : 0.80, fract(id.x * 7.3 + id.y * 3.1)), stone = smoothstep(0.10, 0.10 + soft, room) * (1.0 - smoothstep(0.42, 0.42 + soft, d1 + (fine.b - 0.5) * 0.25)) * there, lit = clamp(dot(to, normalize(uSunAt + 1e-4)) * -1.3, -0.5, 0.5);
              rubble = mix(rubble, rubble * 0.62, there * smoothstep(0.62, 0.40, d1) * (1.0 - stone) * 0.7); rubble = mix(rubble, mix(vec3(0.102, 0.103, 0.097), vec3(0.164, 0.161, 0.146), fract(id.x * 5.7)) * (1.0 + 0.30 * lit), stone); }
            vec3 heath = mix(vec3(0.098, 0.082, 0.042), vec3(0.092, 0.044, 0.026), smoothstep(0.50, 0.58, fine.b * 0.5 + big.a * 0.5)); heath = mix(heath, turf, 0.35);
            c = mix(c, mix(heath, rubble * 0.70, stones), alp * (1.0 - crag)); c = mix(c, c * 0.80, alp * crag);
            firn = smoothstep(0.0, 0.05, big.b * 0.55 + mid.g * 0.45 + smoothstep(84.0, 150.0, vW.y) * 0.30 - 0.18 * smoothstep(0.5, 1.1, vSteep) - 0.625 + (fine.g - 0.5) * 0.10) * smoothstep(82.0, 96.0, vW.y); }
          float trod = (1.0 - crag) * (1.0 - alp) * vMix.w * smoothstep(0.36, 0.52, mid.g + edge);
          c = mix(c, needles * 1.1, trod * 0.6);
          // Fallen leaves: loose drifts of gold that brown as the year goes on.
          if (uLeaves < 0.995) { vec2 p = mat2(0.7, -0.714, 0.714, 0.7) * vW.xz * vec2(4.6, 5.8), at = floor(p), h = fract(sin(vec2(dot(at, vec2(127.1, 311.7)), dot(at, vec2(269.5, 183.3)))) * 43758.5), f = fract(p) - 0.5 + (h - 0.5) * 0.45; float t = h.x * 6.3, soft = length(fwidth(p)) * 0.5;
            f = mat2(cos(t), -sin(t), sin(t), cos(t)) * f; float leaf = 1.0 - smoothstep(0.26 - soft, 0.26 + soft, length(f * vec2(1.0, 1.7))), much = (1.0 - crag) * (1.0 - alp) * (1.0 - smoothstep(0.7, 1.0, vSteep)) * (1.0 - uLeaves) * (0.85 - 0.50 * open) * smoothstep(0.34, 0.56, mid.a * 0.6 + big.g * 0.4 + edge) * smoothstep(1.2, 1.9, bank);
            vec3 tone = mix(mix(vec3(0.34, 0.215, 0.045), vec3(0.245, 0.115, 0.035), h.y), vec3(0.120, 0.078, 0.042), (1.0 - uBloom) * 0.55); c = mix(c, tone, much * 0.38); c = mix(c, tone * (0.8 + 0.5 * h.x), leaf * step(fract(h.y * 7.7), much) * smoothstep(0.02, 0.06, much) * 0.85); }
          // Where he walks the plants wear away, chips lie where he cut, and old fires leave ash.
          vec4 left = texture2D(uMarks, (vW.xz + (fine.rg - 0.5) * 0.9) * MARKS);
          float worn = smoothstep(0.14, 0.50, left.r + (mid.g - 0.5) * 0.3 + edge * 0.5);
          c = mix(c, mix(vec3(0.070, 0.050, 0.030), vec3(0.108, 0.080, 0.049), smoothstep(0.44, 0.56, fine.b)), worn * 0.9);
          // Raked bare for a camp: plain earth with faint drag marks still in it, and a dark, ragged rim where the moss was torn.
          float swept = left.a + (mid.g - 0.5) * 0.5 + (fine.b - 0.5) * 0.55 + edge, raked = smoothstep(0.40, 0.62, swept), drag = sin(vW.x * 9.0 + vW.z * 15.0 + (fine.r - 0.5) * 9.0 + (mid.r - 0.5) * 14.0);
          c = mix(c, vec3(0.060, 0.043, 0.026), smoothstep(0.16, 0.40, swept) * 0.7);
          c = mix(c, mix(vec3(0.088, 0.064, 0.039), vec3(0.120, 0.089, 0.055), smoothstep(0.42, 0.56, fine.b) * 0.6 + smoothstep(0.2, 0.8, drag) * 0.22), raked);
          vec4 dab = texture2D(uNoise, mat2(0.8, -0.6, 0.6, 0.8) * vW.xz * vec2(0.55, 0.30));
          c *= 0.90 + big.b * 0.14 + 0.055 * smoothstep(0.50, 0.56, dab.r) + 0.05 * smoothstep(0.50, 0.56, dab.g);
          vec3 stony = mix(vec3(0.128, 0.120, 0.098), vec3(0.160, 0.150, 0.122), smoothstep(0.47, 0.53, mid.r + edge));
          // Flat stones: rounded cells, a few tones, dark gaps between.
          vec2 q = mat2(0.8, -0.6, 0.6, 0.8) * vW.xz * vec2(3.0, 3.9); float aa = length(fwidth(q)) * 0.7 + 0.02;
          if (bank < 1.25) { vec2 cell = floor(q), f = fract(q); float d1 = 9.0, d2 = 9.0, id = 0.0;
            for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(i, j), h = fract(sin(vec2(dot(cell + g, vec2(127.1, 311.7)), dot(cell + g, vec2(269.5, 183.3)))) * 43758.5); float d = length(g + 0.15 + h * 0.7 - f); if (d < d1) { d2 = d1; d1 = d; id = h.x; } else d2 = min(d2, d); }
            // only some cells hold a stone, each its own size, so it reads as a loose bar and not as paving
            float size = 0.16 + 0.26 * fract(id * 5.7), on = step(0.42, fract(id * 7.3)), round = 1.0 - smoothstep(size - aa, size + aa, d1 + (fine.g - 0.5) * 0.3);
            stony *= mix(0.92, 1.02 + 0.13 * floor(id * 3.0), round * on); }
          stony = mix(stony, mix(vec3(0.044, 0.035, 0.021), vec3(0.064, 0.052, 0.031), smoothstep(0.46, 0.54, fine.b * 0.6 + mid.r * 0.4)), smoothstep(0.35, 0.60, vLie.w));          // mud, not gravel, round still water
          c = mix(stony, c, smoothstep(0.9, 1.2, bank + vLie.w * 0.65));
          vec2 k = mat2(0.6, -0.8, 0.8, 0.6) * vW.xz * vec2(8.0, 11.0); float a2 = length(fwidth(k)) * 0.5, heap = texture2D(uNoise, vW.xz * 0.31).b;
          if (left.g > 0.02) { vec2 at = floor(k), f = fract(k) - 0.5; vec2 h = fract(sin(vec2(dot(at, vec2(127.1, 311.7)), dot(at, vec2(269.5, 183.3)))) * 43758.5);
            f = mat2(cos(h.x * 6.3), -sin(h.x * 6.3), sin(h.x * 6.3), cos(h.x * 6.3)) * (f + (h - 0.5) * 0.4); float chip = (1.0 - smoothstep(0.30 - a2, 0.30 + a2, abs(f.x))) * (1.0 - smoothstep(0.13 - a2, 0.13 + a2, abs(f.y))) * step(h.y, left.g * (0.06 + 0.62 * smoothstep(0.44, 0.62, heap)));
            c = mix(c, vec3(0.30, 0.225, 0.125), smoothstep(0.1, 0.8, left.g) * 0.22); c = mix(c, vec3(0.43, 0.33, 0.19) * (0.8 + 0.4 * h.x), chip * 0.85); }
          float ashy = smoothstep(0.12, 0.7, left.b + edge); c = mix(c, mix(vec3(0.052, 0.045, 0.038), vec3(0.165, 0.152, 0.134), smoothstep(0.40, 0.56, dab.r * 0.5 + fine.b * 0.5)), ashy * 0.8);
          float shore = 1.0 - smoothstep(0.05, 0.30, bank);
          c *= 1.0 - shore * 0.4;
          ${STYLE.calm ? `{ float l = dot(c, vec3(0.3, 0.6, 0.1)); c = mix(vec3(l) * vec3(1.05, 1.0, 0.86), c, 0.80);
            vec3 mA = texture2D(uMoss, vW.xz * 0.31).rgb / vec3(0.075, 0.105, 0.024), dA = texture2D(uDuff, mat2(0.8, -0.6, 0.6, 0.8) * vW.xz * 0.37).rgb / vec3(0.130, 0.080, 0.046), fineA = texture2D(uDuff, vW.zx * 1.13 + 0.4).rgb / vec3(0.130, 0.080, 0.046);
            float green = clamp(max(moss, grassy) * (1.0 - worn) * (1.0 - raked), 0.0, 1.0), rough = mix(dot(dA, vec3(0.33)), dot(mA, vec3(0.33)), green); rough = mix(rough, dot(fineA, vec3(0.33)), 0.40);
            c *= mix(1.0, clamp(rough, 0.35, 1.9), ${(0.55 * STYLE.detail).toFixed(2)} * (1.0 - crag)); }` : ''}
          float soak = max(uWet * (0.55 + 0.45 * mid.g), shore);
          c *= 1.0 - uWet * 0.38;
          gRough = mix(0.97, 0.5, soak * 0.75);
          // Rain gathers in the low spots, holds the sky, and rings where drops land.
          float hollow = big.a * 0.35 + mid.r * 0.40 + texture2D(uNoise, vW.xz * 0.13 + 0.17).b * 0.25 - vMix.w * 0.03;
          gPool = smoothstep(0.592, 0.622, hollow + (uWet - 1.0) * 0.10) * smoothstep(0.25, 0.8, uWet) * step(1.2, bank);
          float rings = 0.0;
          if (uRain > 0.01) for (int k = 0; k < 2; k++) { vec2 r = vW.xz * (1.7 + float(k) * 0.9) + float(k) * 7.3, at = floor(r); vec2 h = fract(sin(vec2(dot(at, vec2(127.1, 311.7)), dot(at, vec2(269.5, 183.3)))) * 43758.5);
            float age = fract(uTime * 0.9 + h.x * 7.0), d = length(fract(r) - 0.3 - h * 0.4); rings += smoothstep(0.035, 0.0, abs(d - age * 0.26)) * (1.0 - age) * step(h.y, 0.25 + uRain * 0.75); }
          c = mix(c, c * 0.40 + mix(vec3(dot(uSky, vec3(0.33))), uSky, 0.4) * 0.11, gPool * 0.85) + uSky * rings * uRain * (0.05 + 0.20 * gPool);
          gRough = mix(gRough, 0.46, gPool);
          diffuseColor.rgb = c;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;')
        // Low firelight showed every fold of the land as a hard line and turned bare earth bright red. The land is lit as if smoother, and its red is held in.
        .replace('#include <opaque_fragment>', (STYLE.calm ? 'outgoingLight.g = max(outgoingLight.g, outgoingLight.r * 0.47 + outgoingLight.b * 0.34); outgoingLight.b = min(outgoingLight.b, outgoingLight.g * 0.92);\n' : '') + 'outgoingLight.g = max(outgoingLight.g, min(outgoingLight.r, outgoingLight.b) * 1.05);\noutgoingLight.g = max(outgoingLight.g, outgoingLight.r * 0.44); outgoingLight.b = max(outgoingLight.b, outgoingLight.r * 0.11);\n' + `
          if (firn > 0.001) { vec2 lee = uSunAt * 1.6; float sag = texture2D(uNoise, (vW.xz + lee) * 0.05).g - texture2D(uNoise, (vW.xz - lee) * 0.05).g; vec3 old = ${SNOW} * vec3(0.70, 0.74, 0.79) * (1.0 + clamp(-sag * 1.1, -0.16, 0.10)) * (0.88 + 0.12 * smoothstep(0.36, 0.58, mid.a * 0.5 + fine.b * 0.5)) * mix(0.80, 1.0, smoothstep(0.1, 0.9, firn)); ${whiten('firn * 0.95', 'old')} }
          if (uFrost + uSnow > 0.0005) {
            float dry = smoothstep(-0.07, -0.01, vW.y), clear = 1.0 - thaw(vW.xz, (mid.g - 0.5) * 1.3 + (fine.r - 0.5) * 1.1 + (dab.g - 0.5) * 0.5), rough = smoothstep(0.30, 0.70, big.b * 0.25 + mid.a * 0.40 + fine.b * 0.35);
            // Frost: thick on the open ground, thin under trees, gone where the sun has reached or a fire warms it.
            float sunny = dot(reflectedLight.directDiffuse, vec3(0.33)) / max(dot(diffuseColor.rgb, vec3(0.33)), 0.004), rime = uFrost * mix(0.45, 1.0, open) * (1.0 - vLid * 0.85) * (1.0 - smoothstep(0.22, 0.8, sunny) * 0.9) * dry * clear * (0.45 + 0.55 * smoothstep(0.36, 0.62, fine.g * 0.6 + dab.r * 0.4));
            ${whiten('rime * 0.36 * (1.0 - crag * 0.7)')}
            // Snow: first a dusting in the hollows of the open, then soft cover. The spruces keep the ground under them thin.
            float deep = uSnow * (1.0 - 0.62 * clamp(vLid + (fine.g - 0.5) * 0.5, 0.0, 1.0) * step(0.001, vLid)) * mix(0.85, 1.12, open), lies = max(smoothstep(rough * 0.045, rough * 0.045 + 0.022, deep), 0.45 * smoothstep(0.0, 0.012, deep) * smoothstep(0.42, 0.58, fine.a * 0.5 + dab.g * 0.5));
            // His tracks: a pressed, blue trough at first, and where he goes often the earth comes through.
            vec2 here = vW.xz + (fine.rg - 0.5) * 0.35; float path = texture2D(uMarks, here * MARKS).r, camp = 0.0;
            // Round a camp the snow is trampled flat, with ragged edges, and thin where he comes and goes most.
            for (int i = 0; i < ${TRODDEN}; i++) if (uTrod[i].z > 0.0) camp = max(camp, 1.0 - smoothstep(uTrod[i].z * 0.70, uTrod[i].z, distance(vW.xz, uTrod[i].xy) + (mid.g - 0.5) * 2.2 + (fine.r - 0.5) * 1.6));
            path = max(path, camp * (0.52 + 0.46 * smoothstep(0.38, 0.62, fine.b * 0.6 + dab.g * 0.4)));
            float press = smoothstep(0.035, 0.17, path + (dab.r - 0.5) * 0.10), wall = (texture2D(uMarks, here * MARKS).r - texture2D(uMarks, (here + uSunAt * 0.38) * MARKS).r) * (1.0 - camp);
            lies *= (1.0 - press * mix(0.72, 0.0, smoothstep(0.03, 0.16, deep))) * (1.0 - smoothstep(0.45, 0.95, path + (fine.b - 0.5) * 0.3) * mix(0.95, 0.45, smoothstep(0.1, 0.5, deep)));
            vec2 far = uSunAt * 1.1; float swell = texture2D(uNoise, (vW.xz + far) * 0.047).g - texture2D(uNoise, (vW.xz - far) * 0.047).g + 0.5 * (texture2D(uNoise, (vW.xz + far * 0.3) * 0.13).r - texture2D(uNoise, (vW.xz - far * 0.3) * 0.13).r);
            vec3 white = ${SNOW} * (1.0 + clamp(-swell * 0.9, -0.13, 0.10)) * (1.0 - clamp(wall * 2.2, -0.10, 0.26)) * mix(vec3(1.0), vec3(0.76, 0.82, 0.90), press) * (0.97 + 0.06 * fine.r);
            lies *= 1.0 - crag * (0.97 - 0.75 * smoothstep(0.60, 0.68, fine.g * 0.4 + grit.r * 0.35 + big.b * 0.25));          // a rock face holds only a dusting
            ${whiten('clamp(lies * dry * clear, 0.0, 1.0)', 'white')}
          }
#include <opaque_fragment>`)
        .replace('#include <normal_fragment_maps>', `
          normal = normalize(mix(normal, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz), 0.55 * (1.0 - max(crag * 0.75, alp * 0.8))));`);
    };
    return m;
  }
  makeWater() {
    const m = new THREE.MeshPhysicalMaterial({ roughness: 0.4, specularIntensity: 0.3, transparent: true, depthWrite: false });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, shared, aurora, spring, { uFrom: this.fromAt, uNoise: { value: this.noiseTex }, uEye: this.eyeAt });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aDepth, aCalm; attribute vec3 aRun; varying float vD, vCalm; varying vec3 vRun; varying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvD = aDepth; vCalm = aCalm; vRun = aRun; vW = position;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vD, vCalm; varying vec3 vW; uniform sampler2D uNoise; uniform float uTime, uIce, uSnow; uniform vec3 uSky; float rip, gIce, calm0, gSnow = 0.0; uniform vec3 uAur, uEye; uniform vec4 uBreak; uniform vec2 uFrom; uniform float uPans; varying vec3 vRun;' + FLOES + CURTAINS(26))
        .replace('#include <color_fragment>', `
          vec2 flow = vec2(0.02, -0.11) * uTime;
          float a = texture2D(uNoise, vW.xz * vec2(0.50, 0.21) + flow).r, b = texture2D(uNoise, vW.xz * vec2(1.15, 0.52) + flow * 1.7 + 0.4).g;
          rip = a * 0.6 + b * 0.4;
          // A pond has no current: slow, faint breaths of wind on dark water.
          float calm = calm0 = smoothstep(0.0, 0.9, abs(vCalm)), clear = smoothstep(0.0, 0.9, vCalm), pond = calm - clear; rip = mix(rip, 0.5 + 0.30 * (texture2D(uNoise, vW.xz * 0.16 + vec2(0.010, 0.007) * uTime).b * 0.6 + texture2D(uNoise, vW.zx * 0.37 - vec2(0.009, 0.012) * uTime).r * 0.4 - 0.5) + clear * 0.34 * (a * 0.35 + b * 0.65 - 0.5), calm);          // a lake has room for small waves
          if (vD < 0.005) discard;
          float deep = smoothstep(0.03, 0.42, vD), far = smoothstep(0.7, 2.6, vD) * calm;
          vec3 c = mix(vec3(0.062, 0.082, 0.058), vec3(0.008, 0.036, 0.040), deep); c = mix(c, mix(vec3(0.040, 0.034, 0.020), vec3(0.010, 0.017, 0.016), smoothstep(0.05, 0.75, vD)), pond); c = mix(c, mix(vec3(0.046, 0.066, 0.052), vec3(0.007, 0.040, 0.050), smoothstep(0.05, 1.1, vD)), clear); c = mix(c, mix(vec3(0.006, 0.020, 0.026), vec3(0.005, 0.024, 0.040), clear), far);
          float foam = smoothstep(0.60, 0.70, rip + (0.09 - vD) * 1.3) * smoothstep(0.24, 0.02, vD) * (1.0 - calm);
          c = mix(c + uSky * (0.030 + 0.16 * (1.0 - 0.68 * clear) * smoothstep(0.54, 0.70, rip)), vec3(0.62, 0.68, 0.66), foam * 0.6);
          vec3 wet = c; gIce = 0.0; float clearness = mix(mix(0.58, 0.95, deep), mix(0.72, 0.97, smoothstep(0.05, 0.6, vD)), calm) * smoothstep(0.0, 0.05, vD);
          // Ice grows out from the shallows. A dark lead stays open over the deepest water until it is thick.
          if (uIce > 0.0002) { vec4 slow = texture2D(uNoise, vW.xz * 0.09), quick = texture2D(uNoise, vW.xz * 0.41); float reach = uIce * 3.6 + smoothstep(0.03, 0.09, uIce) + calm * smoothstep(0.004, 0.03, uIce) * (4.0 + 7.0 * clear), over = mix((uIce - vRun.z) * 3.2 + ((slow.r - 0.5) * 0.17 + (quick.g - 0.5) * 0.07) * min(1.0, uIce * 14.0) - 0.004, reach - vD - 0.012 + ((slow.r - 0.5) * 0.55 + (quick.g - 0.5) * 0.22) * min(1.0, reach * 2.2), calm);          // running water: as thick as it is to walk on
            gIce = smoothstep(0.0, 0.022, over);
            vec3 sheet = mix(vec3(0.115, 0.185, 0.215), vec3(0.245, 0.320, 0.350), smoothstep(0.40, 0.62, slow.b * 0.6 + quick.r * 0.4));
            sheet = mix(sheet, vec3(0.36, 0.44, 0.48), 0.6 * (1.0 - smoothstep(0.02, 0.10, over)));                                       // new ice is white at its lip
            float crack = 1.0 - smoothstep(0.004, 0.013, abs(texture2D(uNoise, vW.zx * 0.055 + 0.21).g - 0.5)); sheet = mix(sheet, vec3(0.46, 0.53, 0.57), crack * 0.45 * smoothstep(0.05, 0.3, over));
            float drift = smoothstep(0.30, 0.70, slow.g * 0.55 + quick.b * 0.45); gSnow = smoothstep(drift * 0.07, drift * 0.07 + 0.03, uSnow) * smoothstep(0.05, 0.22, over) * 0.96;
            c = mix(c, sheet, gIce); clearness = mix(clearness, 0.97, gIce); rip *= 1.0 - gIce; }
          if (uPans > 0.001 && calm < 0.5) ${PANS}
          if (uBreak.w > 0.001) ${ICE_OUT}
          diffuseColor.rgb = c; diffuseColor.a = clearness;`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.62, gIce);')
        .replace('#include <opaque_fragment>', `
          // Still water and bare ice are a mirror for the lights. Each spot shows the part of the sky that an eye above the shore would see in it, broken by the ripples.
          if (uAur.x > 0.004 && gSnow < 0.98) { vec3 to = normalize(vW - uEye); vec2 n = (vec2(texture2D(uNoise, vW.xz * 0.31 + uTime * 0.013).r, texture2D(uNoise, vW.zx * 0.27 - uTime * 0.011).g) - 0.5) * mix(0.16, 0.05, max(gIce, calm0)) + (rip - 0.5) * 0.10 * (1.0 - gIce);
            vec3 up = normalize(vec3(to.x + n.x, -to.y, to.z + n.y)); outgoingLight = outgoingLight * (1.0 - 0.62 * min(1.0, uAur.x * 1.4) * (1.0 - gIce)) + curtains(up, uAur) * mix(mix(0.12, 0.27, calm0), 0.11, gIce) * smoothstep(0.02, 0.25, vD) * (1.0 - gSnow); }
          ${whiten('gSnow')}\n#include <opaque_fragment>`)
        .replace('#include <normal_fragment_maps>', `
          { float h = rip * 0.5; vec2 e = vec2(dFdx(h), dFdy(h)); vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
            vec3 r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1);
            normal = normalize(abs(det) * normal - sign(det) * 0.16 * (e.x * r1 + e.y * r2)); }`);
    };
    return m;
  }

  // ---------- rain, smoke, pointer ----------
  makeRain() {
    const n = 2600, r = rng(3), p = new Float32Array(n * 6), e = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { const x = r() - 0.5, y = r(), z = r() - 0.5; p.set([x, y, z, x, y, z], i * 6); e[i * 2 + 1] = 1; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aEnd', new THREE.BufferAttribute(e, 1));
    this.rainU = { uT: shared.uTime, uC: { value: new THREE.Vector3() }, uS: { value: 40 }, uA: { value: 0 }, uL: { value: new THREE.Color() }, uSl: { value: 0.1 } };
    this.rain = new THREE.LineSegments(g, new THREE.ShaderMaterial({
      uniforms: this.rainU, transparent: true, depthWrite: false,
      vertexShader: 'attribute float aEnd; uniform float uT, uS, uSl; uniform vec3 uC; varying float vA; void main(){ vec3 q = position; float y = fract(q.y - uT * 1.05 - uC.y * 0.0); vec3 w = vec3((fract(q.x - uC.x / uS + 0.5) - 0.5) * uS, y * 17.0, (fract(q.z - uC.z / uS + 0.5) - 0.5) * uS); w.x += uC.x + (y - 1.0) * uSl * 17.0; w.z += uC.z; w.y += uC.y + aEnd * 1.15; w.x += aEnd * uSl * 1.15; vA = 1.0 - aEnd * 0.85; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }',
      fragmentShader: 'uniform vec3 uL; uniform float uA; varying float vA; void main(){ gl_FragColor = vec4(uL, uA * vA); }',
    }));
    this.rain.frustumCulled = false; this.rain.renderOrder = 9; this.rain.visible = false;
    this.scene.add(this.rain);
  }
  // Snowflakes: soft points that sink slowly and wander. Those near a fire catch its light.
  makeSnowfall() {
    const n = 9000, r = rng(9), p = new Float32Array(n * 3), k = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { p.set([r(), r(), r()], i * 3); k.set([(i + 0.5) / n, r()], i * 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aK', new THREE.BufferAttribute(k, 2));
    this.flakeU = { uT: { value: 0 }, uC: { value: new THREE.Vector3() }, uGo: { value: new THREE.Vector2() }, uS: { value: 40 }, uA: { value: 0 }, uPx: { value: 30 }, uL: { value: new THREE.Color() }, uGlow: { value: 0 }, uHearth: season.uHearth, uFloor: season.uFloor };
    this.flakes = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: this.flakeU, transparent: true, depthWrite: false,
      vertexShader: `attribute vec2 aK; uniform float uT, uS, uA, uPx, uGlow; uniform vec3 uC, uL; uniform vec2 uGo; uniform vec4 uHearth[4]; uniform vec4 uFloor[3]; varying vec4 vC;
        void main(){ vec3 q = position; float y = fract(q.y - uT * (0.042 + 0.030 * aK.y)); vec2 at = (fract(q.xz + (uGo * (0.75 + 0.5 * aK.y) - uC.xz) / uS + 0.5) - 0.5) * uS + uC.xz; at += vec2(sin(uT * 0.8 + q.z * 40.0), cos(uT * 0.63 + q.x * 40.0)) * 0.32;
          vec3 w = vec3(at.x, uC.y + y * 17.0, at.y); float warm = 0.0; for (int i = 0; i < 4; i++) if (uHearth[i].w > 0.0) warm += uHearth[i].w * exp(-0.35 * dot(w.xz - uHearth[i].xy, w.xz - uHearth[i].xy) / 3.0) * exp(-abs(y * 17.0 - 5.0) * 0.4);
          float there = smoothstep(0.0, 0.12, uA * 1.12 - aK.x) * smoothstep(0.0, 0.08, y) * smoothstep(1.0, 0.92, y); for (int i = 0; i < 3; i++) if (uFloor[i].z > 0.0 && y * 17.0 < 9.0) { vec2 e = abs(w.xz - uFloor[i].xy) - (uFloor[i].w < 0.0 ? uFloor[i].zz : uFloor[i].zw); there *= smoothstep(0.0, 0.3, max(e.x, e.y)); }
          vC = vec4(uL + vec3(1.5, 0.62, 0.20) * min(warm, 1.0) * uGlow, there * (0.55 + 0.4 * aK.y)); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); gl_PointSize = max(2.0, uPx * (0.055 + 0.060 * aK.y * aK.y)); }`,
      fragmentShader: 'varying vec4 vC; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vC.rgb, vC.a * (1.0 - smoothstep(0.30, 1.0, d))); }' }));
    this.flakes.frustumCulled = false; this.flakes.renderOrder = 9; this.flakes.visible = false; this.scene.add(this.flakes);
  }
  makeSmoke() {
    this.smoke = []; const wisp = T.wisp();
    for (let i = 0; i < 34; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: wisp, transparent: true, opacity: 0, depthWrite: false }));
      s.visible = false; s.renderOrder = 8; this.scene.add(s); this.smoke.push({ s, life: 0 });
    }
  }
  makeHighlight() {
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.5, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xf4ead0, transparent: true, opacity: 0.55, depthWrite: false, depthTest: false }));
    this.ring.renderOrder = 7; this.ring.visible = false; this.scene.add(this.ring);
    // The mouse's own ring has soft edges, inside and out.
    const g = new THREE.RingGeometry(0, 0.47, 56, 12).rotateX(-Math.PI / 2), p = g.attributes.position, c = new Float32Array(p.count * 4);
    for (let i = 0; i < p.count; i++) { const d = Math.hypot(p.getX(i), p.getZ(i)); c.set([1, 0.95, 0.83, d > 0.46 ? 0 : d > 0.42 ? 1 : 0.14], i * 4); }
    g.setAttribute('color', new THREE.BufferAttribute(c, 4));
    this.spot = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false, depthTest: false, toneMapped: false }));
    this.spot.renderOrder = 7; this.spot.visible = false; this.spot.frustumCulled = false; this.scene.add(this.spot);
  }
  // A quiet ring on the ground under the mouse.
  moveSpot(dt) {
    const m = this.spot, to = this.cursor, k = 1 - Math.exp(-dt * 22), soft = 1 - Math.exp(-dt * 12);
    const want = !to || this.ring.visible || this.hover ? 0 : 0.55;                  // it lies on bare ground only, never with the line around a thing
    if (to) {
      if (m.material.opacity < 0.01 || Math.hypot(m.position.x - to.x, m.position.z - to.z) > 12) { m.position.x = to.x; m.position.z = to.z; }
      m.position.x += (to.x - m.position.x) * k; m.position.z += (to.z - m.position.z) * k;
      m.position.y = this.g.world.height(m.position.x, m.position.z) + 0.05;
    }
    m.material.opacity += (want - m.material.opacity) * soft;
    m.visible = m.material.opacity > 0.005;
  }
  // A plant or a stone, as something a line can be drawn around.
  shapeOf(o) { return { id: o.kind + o.x + ',' + o.z, of: o, parts: this.M[o.kind + o.variant].filter(p => !p.berries), gone: World.stripped(o), matrix: new THREE.Matrix4().fromArray(View.place(o, o.y, o.kind === 'rock' ? o.scale * 0.8 : o.scale)) }; }
  // Draw the line around this plant, stone, built thing or animal, or around nothing. Tracks and water have no shape to draw around.
  point(o) {
    let what = null;
    if (o && !Array.isArray(o)) {
      const made = o.type === 'plane' ? this.visit.on && this.visit : o.type ? this.thingMeshes.get(o.id) : this.beasts.shown.get(o.id), parts = this.M[o.kind + o.variant];
      if (made) what = { id: o.id, group: made.group };
      else if (parts) what = this.shapeOf(o);
    }
    this.hover = !!(what && this.grading); this.pointed = what;
  }
  // The thing under the pointer gets its line. Otherwise an animal he has just noticed gets a much fainter one, for a few seconds.
  lineOn(dt) {
    const q = this.g.glance, made = q && this.beasts.shown.get(q.a.id), leaf = q && !made && q.a.kind && q.a.variant !== undefined && this.M[q.a.kind + q.a.variant] ? this.shapeOf(q.a) : null;
    const faint = !this.pointed && q && (leaf || (made && made.show.value > 0.5));      // before that its shape is not there to draw round
    if (q && !(this.g.moment && this.g.moment.a === q.a && this.g.moment.scene) && ((faint && (q.left -= dt) <= 0) || (q.wait -= dt) <= 0)) this.g.glance = null;
    const want = faint ? 0.38 * smooth(0, 0.6, Math.min(q.left, q.wait)) : 1;
    this.select.set(this.pointed || (faint ? leaf || { id: q.a.id, group: made.group } : null));
    if (this.pointed || faint) this.select.strength = this.select.seen > 0.05 ? this.select.strength + (want - this.select.strength) * (1 - Math.exp(-dt * 14)) : want;
  }
  // Close to what he hunts, the view leans that way, just far enough to hold them both.
  leanTo(dt) {
    const a = this.beasts.shown.size && quarry(this.g), to = new THREE.Vector3();
    if (a) { const p = this.g.p, dx = a.x - p.x, dz = a.z - p.z, hw = this.zoom / 2 * (1 - 2 * this.slideTo), hh = this.zoom / 2 / this.aspect / Math.sin(TILT), bx = Math.sin(this.yaw), bz = Math.cos(this.yaw), u = dx * this.right.x + dz * this.right.z, v = dx * bx + dz * bz;
      const slip = (d, h) => Math.sign(d) * Math.min(Math.max(0, Math.abs(d) - h * 0.78), h * 0.72), su = slip(u, hw), sv = slip(v, hh); to.set(this.right.x * su + bx * sv, 0, this.right.z * su + bz * sv); }
    (this.lean ||= new THREE.Vector3()).lerp(to, 1 - Math.exp(-dt * 2.2)); return this.lean;
  }
  mark(at, size = 1) {
    this.ring.visible = !!at;
    if (at) { this.ring.position.set(at.x, this.g.world.height(at.x, at.z) + 0.06, at.z); this.ring.scale.setScalar(size); }
  }

  // Where on the ground a screen point lands.
  ground(px, py) {
    const nx = px / innerWidth * 2 - 1, ny = 1 - py / innerHeight * 2, hw = this.zoom / 2, hh = hw / this.aspect;
    const o = this.focus.clone().addScaledVector(this.right, nx * hw).addScaledVector(this.up, ny * hh);
    let k = 0;
    for (let i = 0; i < 9; i++) { const x = o.x - this.back.x * k, z = o.z - this.back.z * k; k += (o.y - this.back.y * k - this.g.world.height(x, z)) / this.back.y * 0.85; }
    const x = o.x - this.back.x * k, z = o.z - this.back.z * k;
    return { x, z, y: this.g.world.height(x, z) };
  }
  toScreen(x, y, z) {
    const dx = x - this.focus.x, dy = y - this.focus.y, dz = z - this.focus.z, hw = this.zoom / 2, hh = hw / this.aspect;
    const u = dx * this.right.x + dz * this.right.z, v = dx * this.up.x + dy * this.up.y + dz * this.up.z;
    return { x: (u / hw + 1) / 2 * innerWidth, y: (1 - v / hh) / 2 * innerHeight };
  }
  // The animals are drawn elsewhere: beastsAt(px, py, at), once there is one, gives those under the pointer, nearest first.
  // What the pointer is on: things made, plants at that spot, and the nearest tree standing over it.
  pick(px, py) {
    const at = this.ground(px, py), g = this.g, w = g.world, objects = [], things = [];
    const dist = o => Math.hypot(o.x - at.x, o.z - at.z);
    const reach = { hut: 1.5, trunk: 1.4, post: 0.7, fire: 0.95, boots: 0.4, trap: 0.9, pit: 0.85, pile: 0.9, pack: 0.6, bed: 1.1, stump: 0.6, carcass: 1.7 };
    // A roof hangs above the ground, so pointing at the cloth counts as well as pointing at what is under it.
    const lift = 1.6 / this.back.y, roof = { x: at.x + this.back.x * lift, z: at.z + this.back.z * lift };
    if (lying(g)) for (let y = 0.3; y < 2.4; y += 0.5) if (onPlane(g, at.x + this.back.x * y / this.back.y, at.z + this.back.z * y / this.back.y)) { things.push([0.2, planeThing(g)]); break; }
    for (const t of g.things) {
      if (t.type === 'wall') {          // its face counts, up to the top
        if (Math.hypot(t.x - at.x, t.z - at.z) > 4) continue; const c = Math.cos(t.rot), s = Math.sin(t.rot), up = t.done ? 1.7 : 0.2; let hit = false;
        for (let h = 0; h <= up && !hit; h += 0.2) { const k = h / this.back.y, x = at.x + this.back.x * k - t.x, z = at.z + this.back.z * k - t.z; hit = Math.abs(x * c - z * s) < 0.02 + (t.len || 1) / 2 && Math.abs(x * s + z * c) < 0.17; }
        if (hit) things.push([0.8, t]); continue;
      }
      if (t.type === 'roof') { const k = 2 / this.back.y, x = at.x + this.back.x * k - t.x, z = at.z + this.back.z * k - t.z; if (t.rafters && Math.abs(x) < t.w / 2 + 0.2 && Math.abs(z) < t.d / 2 + 0.2 && !(Math.abs(g.p.x - t.x) < t.w / 2 && Math.abs(g.p.z - t.z) < t.d / 2)) things.push([0.9, t]); continue; }
      if (t.type === 'slab') { const k = (t.up - g.world.height(t.x, t.z)) / this.back.y; if (covering(t, at.x + this.back.x * k, at.z + this.back.z * k) && !covering(t, g.p.x, g.p.z)) things.push([0.75, t]); continue; }
      const lodge = lodgeKind(t);
      if (lodge) {          // its whole outline counts, but from inside only the wall does
        const h = lodge.size[0] / 4, inn = Math.hypot(g.p.x - t.x, g.p.z - t.z) < h * 0.9 && !lodge.store; let hit = false;
        for (let y = lodge.store ? 1.8 : 0; y <= lodge.high * (t.done ? 0.9 : 0) + 0.01 && !hit; y += 0.25) { const k = y / this.back.y, w = h * (lodge.store ? 0.95 : 1 - 0.55 * (y / lodge.high) ** 2), x = at.x + this.back.x * k - t.x, z = at.z + this.back.z * k - t.z; hit = lodge.round ? Math.hypot(x, z) < w : Math.max(Math.abs(x), Math.abs(z)) < w; if (inn) { hit = y === 0 && Math.max(Math.abs(x), Math.abs(z)) > h - 0.5 && hit; if (y > 0) break; } }
        if (hit || (lodge.store && dist(t) < 0.95)) things.push([0.95, t]); continue;
      }
      if (t.loft) { const k = 1.55 / this.back.y; if (Math.hypot(at.x + this.back.x * k - t.x, at.z + this.back.z * k - t.z) < 0.75 && roomAt(g, g.p.x, g.p.z) === roomAt(g, t.x, t.z)) things.push([0.4, t]); continue; }
      let d = dist(t);
      if (t.type === 'line' || t.type === 'limb') {          // pointing at anything that hangs there counts, from the cord down to the hems
        const half = t.type === 'line' ? t.span / 2 : 0.5; let hit = 9; for (let y = 0.7; y <= 1.75; y += 0.21) { const x = at.x + this.back.x * y / this.back.y, z = at.z + this.back.z * y / this.back.y, k = clamp((x - t.x) * Math.sin(t.rot) + (z - t.z) * Math.cos(t.rot), -half, half); hit = Math.min(hit, Math.hypot(t.x + Math.sin(t.rot) * k - x, t.z + Math.cos(t.rot) * k - z)); }
        if (hit < 0.2) things.push([0.3 + hit, t]); continue;
      }
      if (isRoof(t)) { if (under(t, at.x, at.z, 0.15) || under(t, roof.x, roof.z, 0.1)) things.push([Math.min(1, d), t]); continue; }
      if (t.type === 'trunk') { const L = 6 * t.scale, k = clamp((at.x - t.x) * Math.sin(t.rot) + (at.z - t.z) * Math.cos(t.rot), 0, L); d = Math.hypot(t.x + Math.sin(t.rot) * k - at.x, t.z + Math.cos(t.rot) * k - at.z); }
      const off = fromThing(t, at.x, at.z); if (off !== null) { if (off < 0.35) things.push([off ? 1 + off : d * 0.5, t]); continue; }          // its own squares come before its neighbours'
      if (d < (reach[t.type] || 1)) things.push([d, t]);
    }
    for (const o of w.near(at.x, at.z, 3.4)) {
      const K = KINDS[o.kind];
      let d = dist(o);
      if (o.kind === 'log') { const L = 2.6 * o.scale, c = Math.cos(o.rot), s = -Math.sin(o.rot), k = clamp((at.x - o.x) * c + (at.z - o.z) * s, -L, L); d = Math.hypot(o.x + c * k - at.x, o.z + s * k - at.z) + 0.2; if (d < 0.8) objects.push([d, o]); continue; }
      if (d < (K.tree ? 0.75 : wide(o) * 0.95)) objects.push([d, o]);
    }
    // Pointing at a tree's trunk or crown also counts, unless its branches have parted there.
    let front = null;
    for (const o of this.shownTrees || []) {
      if (o.gone || this.through(o, px, py)) continue;
      const a = this.toScreen(o.x, o.y, o.z), b = this.toScreen(o.x, o.y + tall(o), o.z), k = (a.y - py) / (a.y - b.y);
      if (k < -0.02 || k > 1.02) continue;
      const m = innerWidth / this.zoom, half = (o.kind === 'snag' ? 0.3 : Math.max(0.25, wide(o) * (1.02 - k))) * m;
      const off = Math.abs(px - a.x);
      if (off > half) continue;
      const depth = o.x * this.back.x + o.z * this.back.z + (off < 0.3 * m ? 3 : 0);
      if (!front || depth > front[0]) front = [depth, o];
    }
    objects.sort((a, b) => a[0] - b[0]); things.sort((a, b) => a[0] - b[0]);
    const list = objects.map(o => o[1]).slice(0, 2);
    if (front && !list.includes(front[1])) { if (things.length) list.push(front[1]); else list.unshift(front[1]); }
    return { at, objects: list.slice(0, 3), things: things.map(t => t[1]).slice(0, 3), beasts: this.beasts.pick(px, py, at) };
  }

  // ---------- light ----------
  // Everything here follows from the clock, the clouds and the moon, so no two hours look alike.
  light(dt) {
    const g = this.g, w = g.env.weather, s = g.weather.sun(g.t), m = g.weather.moon(g.t);
    const day = s.light, storm = smooth(0.3, 0.9, w.rain) * smooth(0.6, 1, w.cloud), low = 1 - smooth(0.08, 0.5, s.alt), down = 1 - smooth(-0.04, 0.11, s.alt);
    const moon = m.light * (1 - w.cloud * 0.92) * smooth(0, 0.15, m.alt);
    const white = smooth(0.012, 0.09, season.uSnow.value), look = name => lookOf(name, white);
    const q = look('clear');
    const morning = (g.t % 1440) < 720; blend(q, look(morning ? 'dawn' : 'golden'), low * 0.85); blend(q, look('overcast'), smooth(0.4, 0.95, w.cloud)); blend(q, look('storm'), storm);
    blend(q, look('dusk'), down * (1 - w.cloud * 0.5));
    // The sun has to be gone before the moon can throw a shadow, so one fades out before the other fades in.
    const dark = look('dark'); dark.ambient *= 1.7;         // eyes get used to the dark
    const night = blend(dark, look('moon'), moon), sunPower = q.power * smooth(-0.06, 0.06, s.alt), moonPower = night.power * (1 - smooth(-0.17, -0.07, s.alt));
    blend(q, night, 1 - day);
    q.direct = s.alt > -0.06 ? sunPower : moonPower; const byMoon = moonPower * moon;
    // The northern lights are a lamp as wide as the sky. They come from high in the north, greener than anything else at night, and the strong ones throw soft shadows.
    const sheen = this.northern(dt), lit = sheen.level * sheen.level * 0.6 + sheen.level * 0.4, byLights = s.alt < -0.17 && lit * 3 > byMoon;
    if (byLights) q.direct = lerp(moonPower, lerp(1.5, 0.85, white) * (0.92 + 0.08 * Math.sin(aurora.uAur.value.z * 0.7)), lit);
    if (lit > 0.002) { const over = lit * (1 - 0.45 * moon); q.sky.lerp(GREEN.clone().lerp(ROSE, 0.15 * sheen.hot), 0.24 * over); q.bounce.lerp(UNDER, 0.35 * over); q.ambient += lerp(-0.4, -1.6, white) * over * over; q.saturation += 0.16 * over; q.contrast += 0.06 * over; q.mist *= 1 - 0.6 * over; q.mistC.lerp(UNDER, 0.5 * over); q.haze.lerp(UNDER, 0.4 * over); }
    // Clouds, rain and nightfall all arrive gently.
    const last = this.look, skip = !last || Math.abs(g.t - this.lookAt) > 20;
    this.lookAt = g.t; this.look = skip ? q : blend(last, q, 1 - Math.exp(-dt * 1.2));
    const aim = (alt, az) => new THREE.Vector3(-Math.sin(az) * Math.cos(alt), Math.sin(alt), Math.cos(az) * Math.cos(alt)).normalize();
    const bySun = s.alt > -0.06;
    // The true direction, so shadows tell the time and which way is north. Small jumps of the clock are eased over.
    const aimed = bySun ? aim(above(s.alt, 0.18), s.az) : byLights ? aim(0.95, Math.PI - 0.6 + 0.5 * Math.sin(aurora.uAur.value.z * 0.021)) : aim(above(m.alt, 0.2), m.az);
    if (skip || !this.sunAim || this.sunAim.bySun !== bySun) this.sunAim = { bySun, d: aimed };
    else this.sunAim.d.lerp(aimed, 1 - Math.exp(-dt * 5)).normalize();
    this.sunDir = this.sunAim.d.clone();
    const now = this.look;
    this.sun.color.copy(bySun ? q.sun : night.sun); if (byLights) this.sun.color.lerp(CURTAIN, Math.min(1, lit * 2.2)); this.sun.intensity = now.direct;
    this.sky.color.copy(now.sky); this.sky.groundColor.copy(now.bounce); this.sky.intensity = now.ambient;
    this.r.toneMappingExposure = now.exposure;
    this.scene.fog.color.copy(now.haze); this.scene.fog.near = now.near; this.scene.fog.far = now.far;
    const grade = `saturate(${now.saturation.toFixed(3)})`;
    if (!this.grading && this.grade !== grade) this.r.domElement.style.filter = this.grade = grade;
    this.scene.background = this.sky.color.clone().multiplyScalar(0.1);
    shared.uSky.value.copy(this.sky.color).multiplyScalar(this.sky.intensity * 0.3);
    shared.uRain.value = smooth(0.02, 0.5, w.rain); this.sunAt.value.set(this.sunDir.x, this.sunDir.z).normalize();
    // The ground stays dark for a while after rain.
    shared.uWet.value = clamp((g.fuel.fine - 0.2) * 1.6, 0, 1);
    this.moveAir(dt, w);
    // Rain thins out as it turns to snow, and the other way round.
    const come = skip ? 1 : 1 - Math.exp(-dt * 0.9), fall = w.snow || 0; this.rainShown = lerp(this.rainShown || 0, w.rain, come); this.snowShown = lerp(this.snowShown || 0, fall, come);
    this.rain.visible = this.rainShown > 0.02;
    this.rainU.uA.value = clamp(this.rainShown * 0.9, 0.16, 0.62) * smooth(0.02, 0.06, this.rainShown);
    this.snowing(dt, w, day); this.rainU.uSl.value = clamp(w.wind / 60, 0.03, 0.35);
    this.rainU.uL.value.copy(this.sky.color).multiplyScalar(0.12 + 1.1 * day); this.falls.update(this.g.p, innerHeight / (this.zoom / this.aspect), this.rainU.uL.value);
  }

  // How strong the northern lights are now, and where their curtains have got to. They come and go gently, whatever the clock does.
  northern(dt) {
    const g = this.g, to = this.lights || g.weather.lights(g.t), u = aurora.uAur.value, jump = this.lights || Math.abs(g.t - (this.auroraAt ?? -1e9)) > 20, k = jump ? 1 : 1 - Math.exp(-dt * 0.9);
    this.auroraAt = g.t; u.x = lerp(u.x, to.level, k); u.y = lerp(u.y, to.hot, k); u.z = (u.z + dt * (0.5 + 0.9 * u.x)) % 4096; return { level: u.x, hot: u.y };
  }

  // The season as it is shown follows the season as it is, gently, so nothing jumps when time runs fast.
  seasons(dt) {
    const s = { ...newSeason(), ...(this.g.season || {}) }, y = this.year, k = y ? 1 - Math.exp(-dt * 1.6) : 1; if (!y) this.year = { ...s }; else for (const n in s) if (Number.isFinite(s[n])) y[n] = Math.abs(s[n] - y[n]) < 1e-5 ? s[n] : lerp(y[n] ?? s[n], s[n], k);
    const now = this.year, was = this.filledAt; season.uSnow.value = now.snow; season.uFrost.value = now.frost; season.uLeaves.value = now.leaves; season.uBloom.value = now.bloom; season.uGreen.value = greenBy(this.g.t); season.uIce.value = now.ice;
    { const b = breakup(this.g), u = spring.uBreak.value; spring.uPans.value = lerp(spring.uPans.value, pans(this.g), k); u.set(lerp(u.x, b.run, k), lerp(u.y, b.still, k), (u.z + dt * (0.45 + 0.35 * b.run)) % 4000, lerp(u.w, b.rot, k)); this.fromAt.value.set(this.back.x, this.back.z); }
    if (was && (Math.abs(was.leaves - now.leaves) > 0.02 || Math.abs(was.bloom - now.bloom) > 0.02 || Math.abs(was.berries - now.berries) > 0.05 || (was.snow !== now.snow && Math.abs(Math.min(0.15, was.snow) - Math.min(0.15, now.snow)) > 0.004))) this.lastFill = null;
  }
  snowing(dt, w, day) {
    const u = this.flakeU, a = this.snowShown; this.flakes.visible = a > 0.01; if (!this.flakes.visible) return;
    const x = shared.uGust.value.x, z = shared.uGust.value.y, go = w.wind * 0.22; u.uT.value += dt; u.uGo.value.x += x * go * dt; u.uGo.value.y += z * go * dt;
    u.uA.value = clamp(0.22 + a * 0.75, 0, 1) * smooth(0.01, 0.15, a); this.flakes.geometry.setDrawRange(0, Math.ceil(9000 * Math.min(1, u.uA.value * 1.12))); u.uPx.value = this.r.domElement.width / this.zoom; u.uL.value.copy(this.sky.color).lerp(PALE, 0.55).multiplyScalar(0.55 + 0.85 * day); u.uGlow.value = 1 - 0.8 * day;
  }

  // The wind as it is seen. It rises before the weather turns, and its gusts travel across the land.
  moveAir(dt, w) {
    const k = this.windShown === undefined ? 1 : 1 - Math.exp(-dt * 0.7), strong = clamp(w.wind / 12, 0.05, 1.5) * (1 + 0.7 * w.coming);
    this.windShown = lerp(this.windShown ?? 0, Math.min(1.7, strong), k); shared.uWind.value = this.windShown;
    const x = Math.sin(w.from || 0), z = Math.cos(w.from || 0), u = shared.uGust.value;
    // When the wind goes round it drops, turns, and rises again. Turning the waves while they show would shake the whole forest.
    const turned = k < 1 && Math.hypot(u.x - x, u.y - z) > 0.02; this.lull = k === 1 ? 1 : clamp((this.lull ?? 1) + (turned ? -dt : dt) / 4, 0, 1); u.w = (u.w + dt * (0.55 + this.windShown * 0.9)) % 6283.1853; if (!turned || this.lull === 0) { u.x = x; u.y = z; } u.z = this.windShown * this.lull * this.lull;
    const wave = 0.5 + 0.5 * Math.sin((this.focus.x * u.x + this.focus.z * u.y) * 0.16 - u.w); this.gust = wave * wave;
  }

  frame(dt, menuOpen) {
    const g = this.g, p = g.p, w = g.world;
    shared.uTime.value += dt; this.time = shared.uTime.value;
    this.zoom += (this.reachOut(dt) - this.zoom) * Math.min(1, dt * 8);
    this.glide(dt); this.slide += (this.slideTo - this.slide) * (1 - Math.exp(-dt * 7)); if (Math.abs(this.slideTo - this.slide) < 2e-4) this.slide = this.slideTo;
    if (this.speed === 0) dt = 0;                           // paused: the view can still turn and zoom, but nothing moves
    const y = this.footing(p.x, p.z);
    this.focus.sub(this.slid);                             // everything drawn and picked goes by the focus, so moving it is all it takes
    this.focus.lerp(new THREE.Vector3(p.x, y + 0.6, p.z), Math.min(1, dt * 7 * (this.speed || 1)));
    if (this.focus.distanceTo(new THREE.Vector3(p.x, y, p.z)) > 12) this.focus.set(p.x, y + 0.6, p.z);
    this.focus.add(this.slid.copy(this.right).multiplyScalar(this.slide * this.zoom).add(this.leanTo(dt)));
    this.seasons(dt);
    this.stream(this.tiles.size === 0);
    // Lighter trees once they are small on screen, with a gap between the two switching points so they never flip back and forth.
    if (this.zoom > 38) this.farWanted = 1; else if (this.zoom < 34) this.farWanted = 0;
    const was = this.farness, want = this.farWanted || 0;
    if (was !== want) { this.farness = clamp(was + Math.sign(want - was) * dt / 0.7, 0, 1); if (was === 0 || was === 1 || this.farness === want) this.lastFill = null; }
    const L = this.lastFill;
    if (!L || Math.hypot(L.x - this.focus.x, L.z - this.focus.z) > 0.9 || Math.abs(L.zoom - this.zoom) > 0.4 || Math.abs(Math.sin((L.yaw - this.yaw) / 2)) > 0.02 || L.sun.dot(this.sunDir) < 0.9995) this.fill();

    const hw = this.zoom / 2, hh = hw / this.aspect;
    Object.assign(this.cam, { left: -hw, right: hw, top: hh, bottom: -hh });
    this.cam.position.copy(this.focus).addScaledVector(this.back, 110); this.cam.lookAt(this.focus); this.cam.updateProjectionMatrix();

    this.eyeAt.value.copy(this.focus).addScaledVector(this.back, Math.max(14, this.zoom * 0.5));
    this.light(dt);
    // Shadows follow the view in whole-texel steps so they do not shimmer.
    const S = this.sun.shadow.camera, ext = this.shadowReach(Math.max(hw * 1.15, hh * 1.65) + 7), tex = 2 * ext / this.sun.shadow.mapSize.x, q = this.sunDir;
    if (S.right !== ext) { Object.assign(S, { left: -ext, right: ext, top: ext, bottom: -ext, near: 1, far: 190 }); S.updateProjectionMatrix(); }
    const sx = new THREE.Vector3().crossVectors(Math.abs(q.y) > 0.99 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), q).normalize(), sy = new THREE.Vector3().crossVectors(q, sx);
    const c = this.focus.clone(), a = c.dot(sx), b = c.dot(sy);
    c.addScaledVector(sx, Math.round(a / tex) * tex - a).addScaledVector(sy, Math.round(b / tex) * tex - b);
    this.sun.target.position.copy(c); this.sun.position.copy(c).addScaledVector(q, 95);

    this.person.neck = this.neck;
    this.person.update(g, y + (g.lying && g.inside && g.inside.logs ? 0.24 : 0), dt * (this.speed || 1));
    // The headlamp's pool of light swings after the head instead of jumping with it.
    const ease = 1 - Math.exp(-dt * 6), beam = new THREE.Vector3(p.x + Math.sin(p.dir) * 1.2, y + 2.1, p.z + Math.cos(p.dir) * 1.2);
    this.lamp.intensity += ((g.lampOn ? 22 * smooth(0.85, 0.6, g.env.light) : g.candleOn ? 7 * smooth(0.85, 0.5, g.env.light) : g.glow ? (9 + Math.sin(shared.uTime.value * 7.3) * 0.35 + Math.sin(shared.uTime.value * 3.1) * 0.5) * smooth(0.9, 0.5, g.env.light) : 0) - this.lamp.intensity) * ease;
    // A stone lamp borrows the same light, from where it stands.
    { const own = g.glow && !g.lampOn && !g.candleOn; if (own) beam.set(g.glow.x, g.world.height(g.glow.x, g.glow.z) + 1.25, g.glow.z); this.lamp.color.setHex(own ? 0xffb266 : 0xfff2d8); }
    if (this.lamp.position.distanceTo(beam) > 6) this.lamp.position.copy(beam); else this.lamp.position.lerp(beam, ease);
    if (!menuOpen) this.partTrees(dt); this.swapTrees();
    this.props.fadeRoofs && this.props.fadeRoofs(dt);
    // No line on a roof that is being looked through.
    const heavy = 0.035 + 0.045 * smooth(0.02, 0.15, season.uSnow.value);          // in snow the dark rim of a shelter is wider
    for (const { group } of this.thingMeshes.values()) for (const l of group.userData.lines || []) { if (l.userData.middle && l.userData.wide !== heavy) { l.userData.wide = heavy; l.scale.setScalar(1 + heavy); l.position.copy(l.userData.middle).multiplyScalar(-heavy); } l.visible = !(l.parent.material.transparent && l.parent.material.opacity < 0.95); }
    this.moveSpot(dt);
    this.updateFires(dt);
    { const w = g.env.weather, d = this.look, sun = g.weather.sun(g.t), jump = Math.abs(g.t - (this.steamAt ?? -1e9)) > 20, from = shared.uGust.value; this.steamAt = g.t; this.steam.step(dt, steamAt(g), { x: from.x * (0.4 + w.wind * 0.35), y: from.y * (0.4 + w.wind * 0.35) }, smooth(0.02, 0.22, sun.alt), MIST.copy(d.mistC).multiplyScalar(lerp(0.75, 1.15, sun.light)), GLOW.copy(this.sun.color).multiplyScalar(1.5), sun.alt > -0.05 ? 1 - smooth(0.12, 0.4, sun.alt) : 0, jump); }
    { const u = shared.uGust.value; this.alive.frame(dt, u.x, u.y, this.gust || 0); }
    this.beasts.frame(dt); this.visit.frame(dt);
    this.marks.update(g.marks, p.x, p.z);
    for (const f of this.falling) {
      f.v += Math.sin(f.a) * 3.4 * dt; f.a += f.v * dt;
      if (f.a > f.stop) { f.done = true; this.scene.remove(f.group); for (const m of f.parts) m.geometry.dispose(); const m = this.thingMeshes.get(f.id); if (m) m.group.visible = true; this.onThud && this.onThud(); }
      f.group.quaternion.setFromAxisAngle(f.axis, Math.min(f.stop, f.a));
      // It slides off the stump as it goes over, and the crown gives way when it meets the ground.
      const k = Math.min(1, f.a / f.stop), off = k * k, flat = smooth(0.8, 1, k); f.group.position.set(f.at[0] + f.out[0] * off, f.at[1] + f.out[1] * off, f.at[2] + f.out[2] * off);
      for (const m of f.parts) m.morphTargetInfluences[0] = flat;
    }
    this.falling = this.falling.filter(f => !f.done);
    this.rainU.uC.value.set(this.focus.x, this.focus.y - 4, this.focus.z); this.rainU.uS.value = this.zoom * 1.5 + 8; this.flakeU.uC.value.copy(this.rainU.uC.value); this.flakeU.uS.value = 72;
    this.lightPeople(dt); thingLine(this.person.light, innerWidth, innerHeight, 1.3 * (STYLE.line || 1));
    if (this.grading) { this.air(dt); this.see(dt); this.lineOn(dt); this.select.step(dt || 0.016); this.grading.u.uLine.value = 1.5 * this.r.getPixelRatio(); this.liftHead(dt); if (this.gaze) this.lookUp(); else this.grading.render(this.scene, this.cam); } else this.r.render(this.scene, this.cam);
  }

  // While he stands and watches the sky, the view goes with his eyes: it darkens for a moment, like a blink, and opens on the other picture.
  liftHead(dt) {
    const g = this.g, a = g.current, up = !!(a && a.sky && a.phase === 'work' && !g.moment?.scene), u = this.grading.u;
    if (this.held !== g) { this.held = g; this.gaze = null; this.blink = 0; }
    if (up !== !!this.gaze) { this.blink = Math.min(1, (this.blink || 0) + Math.max(dt, 0.016) / 0.45); if (this.blink === 1) this.gaze = up ? { yaw: this.yaw + Math.PI, pitch: 0.38, off: 10, high: 2.2, fov: 74 } : null; } else this.blink = Math.max(0, (this.blink || 0) - Math.max(dt, 0.016) / 0.7);
    if (this.blink > 0) u.uExposure.value *= 1 - this.blink * this.blink * (3 - 2 * this.blink);
  }
  // What he sees when he lifts his head: the camp and the trees from low behind him, and the whole sky over them.
  lookUp() {
    const e = this.eye, z = this.gaze, u = this.grading.u, p = this.g.p, x = p.x - Math.sin(z.yaw) * z.off, zz = p.z - Math.cos(z.yaw) * z.off, open = shared.uOpenSize.value, kept = open.map(o => o.clone());
    e.fov = z.fov || 62; e.aspect = this.aspect; e.position.set(x, Math.max(this.groundAt(x, zz), this.groundAt(p.x, p.z)) + z.high, zz); e.lookAt(e.position.x + Math.sin(z.yaw) * Math.cos(z.pitch), e.position.y + Math.sin(z.pitch), e.position.z + Math.cos(z.yaw) * Math.cos(z.pitch)); e.near = z.off * 0.62; e.updateProjectionMatrix();
    this.eyeAt.value.copy(e.position); for (const o of open) o.set(0, 0); this.dome.visible = true; const pick = this.grading.pick; this.grading.pick = null;
    const was = { uMist: u.uMist.value, uFog: u.uFog.value, uClouds: u.uClouds.value, uAO: u.uAO.value, uShaft: u.uShaft.value, uPick: u.uPick.value }, see = u.uSee.value.z; for (const n in was) u[n].value = 0; u.uSee.value.z = 0;
    this.grading.render(this.scene, e);
    for (const n in was) u[n].value = was[n]; u.uSee.value.z = see; this.grading.pick = pick; this.dome.visible = false; open.forEach((o, i) => o.copy(kept[i]));
  }

  // Where his feet are: the ground, or the ice once it bears over that depth of water. The same thickness as in the water's picture.
  footing(x, z) { if (this.g.onLog) { const q = logUnder(this.g, x, z); if (q) return logTop(this.g, q); }
    const h = this.g.world.height(x, z); return h < 0 && season.uIce.value > 0.015 ? lerp(h, 0, smooth(0.015, 0.04, iceAt(this.g, x, z))) : h; }
  // Height of the ground as drawn, read from the pieces of land already built. Much quicker than working it out again.
  groundAt(x, z) {
    const cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK), L = this._tile, t = L && L.cx === cx && L.cz === cz && this.tiles.has(L.key) ? L : (this._tile = this.tiles.get(cx + ',' + cz));
    if (!t) return this.focus.y;
    t.key ||= cx + ',' + cz;
    return t.mesh.geometry.attributes.position.array[(Math.round((z / CHUNK - cz) * CELLS) * (CELLS + 1) + Math.round((x / CHUNK - cx) * CELLS)) * 3 + 1];
  }

  // Where he looks. Walking and working he looks ahead. Standing still his head follows the mouse, as far as a neck and shoulders turn.
  lookWay(dt) {
    const g = this.g, p = g.p, c = this.cursor, q = g.glance; let turn = 0;
    if (q && !g.asleep && !g.lying && !(g.current && g.current.phase === 'work')) { const a = Math.atan2(q.a.x - p.x, q.a.z - p.z) - p.dir; turn = clamp(Math.atan2(Math.sin(a), Math.cos(a)), -1.5, 1.5); } else
    if (c && !g.moving && !g.asleep && !g.lying && !(g.current && g.current.phase === 'work') && Math.hypot(c.x - p.x, c.z - p.z) > 1.2) { const a = Math.atan2(c.x - p.x, c.z - p.z) - p.dir; turn = clamp(Math.atan2(Math.sin(a), Math.cos(a)), -1.9, 1.9); }
    this.neck = (this.neck || 0) + (turn - (this.neck || 0)) * (1 - Math.exp(-dt * 6));
    return p.dir + this.neck;
  }
  see(dt) {
    const g = this.g, u = this.grading.u, on = this.backdrop !== g, lights = [];
    for (const { t, group } of this.thingMeshes.values()) if (t.type === 'fire' && group.userData.glow > 0.05) lights.push([t.x, t.z, 4 + 7 * Math.min(1.4, Math.sqrt((group.userData.heat || 0) / 9))]);
    if (this.lamp.intensity > 0.5) lights.push([this.lamp.position.x, this.lamp.position.z, 13 * Math.min(1, this.lamp.intensity / 15)]);
    this.sight.sheen = aurora.uAur.value.x; if (on) this.sight.update(g, dt, { look: this.lookWay(dt), ground: (x, z) => this.groundAt(x, z), mist: Math.min(1.5, u.uMist.value + u.uFog.value * 1.1), lights });
    u.tSee.value = this.sight.tex; u.uSee.value.set(this.sight.scale, this.sight.px * 0.8, on ? 1 - 0.7 * aurora.uAur.value.x : 0); u.uVeilC.value.copy(this.look.cool); u.uDim.value.set(0.83, 0.90);
  }
  // From a ridge, a meadow or a lake shore the view slowly widens a little, and closes in again under the trees.
  reachOut(dt) {
    const want = this.backdrop === this.g || !this.grading ? 0 : smooth(0.16, 0.5, this.sight.open);
    this.vista = (this.vista || 0) + (want - (this.vista || 0)) * (1 - Math.exp(-dt * 0.6));
    // Something big is hunted from farther off, so the view opens until both of them fit.
    const a = quarry(this.g), p = this.g.p; let fit = 1; if (a) { const dx = a.x - p.x, dz = a.z - p.z, u = Math.abs(dx * this.right.x + dz * this.right.z), v = Math.abs(dx * Math.sin(this.yaw) + dz * Math.cos(this.yaw)); fit = clamp(Math.max(u / (1 - 2 * this.slideTo), v * this.aspect * Math.sin(TILT)) / (this.zoomTo * 0.72), 1, Math.max(1.4, 50 / this.zoomTo)); }
    this.fit = (this.fit || 1) + (fit - (this.fit || 1)) * (1 - Math.exp(-dt * 1.6));
    return Math.max(this.zoomTo, Math.min(62, this.zoomTo * Math.max(this.fit, 1 + 0.34 * this.vista)));
  }

  // What hangs in the air: cloud shadows, mist, slanting light, and the colour of the hour.
  air(dt) {
    const u = this.grading.u, now = this.look, w = this.g.env.weather, hw = this.zoom / 2, up = this.sunAim.bySun;
    u.uTime.value = shared.uTime.value; u.uAt.value.copy(this.cam.position); u.uBack.value.copy(this.back); u.uRight.value.copy(this.right); u.uUp.value.copy(this.up);
    u.uHalf.value.set(hw, hw / this.aspect); u.uRange.value.set(this.cam.near, this.cam.far); u.uSun.value.copy(this.sunDir);
    // Broken cloud throws the most shadow. A clear sky still has a few, and a closed one has none.
    const broken = 0.42 + 0.58 * smooth(0.05, 0.35, w.cloud) - smooth(0.6, 0.9, w.cloud), lit = up ? smooth(0.6, 3.5, this.sun.intensity) : 0.5 * smooth(0.8, 3, this.sun.intensity);
    u.uClouds.value = clamp(broken, 0, 1) * lit;
    const pace = (0.35 + w.wind * 0.12) * 0.0085 * dt; u.uDrift.value.x += Math.sin(w.from || 0) * pace; u.uDrift.value.y += Math.cos(w.from || 0) * pace;
    u.uMist.value = now.mist * (1 - 0.75 * smooth(3, 11, w.wind)) * (1 - 0.55 * season.uFrost.value); u.uLow.value = this.focus.y - 1.2;
    // Morning fog: a pale veil that gathers with distance. What is near stays clear, and the far land still shows through.
    const p = this.g.p; u.uFog.value += ((w.fog || 0) * (0.35 + 0.65 * this.g.env.light) - u.uFog.value) * (Math.abs(this.g.t - (this.airAt ?? -1e9)) > 20 ? 1 : 1 - Math.exp(-dt * 0.8)); this.airAt = this.g.t; u.uMan.value.set(p.x, this.focus.y, p.z);
    u.uMistC.value.copy(now.mistC); u.uShaftC.value.copy(this.sun.color); u.uShaft.value = now.shaft * (up ? 1 : 0) * (1 - smooth(0.4, 0.8, w.cloud));
    u.uExposure.value = now.exposure; u.uSat.value = now.saturation; u.uEmber.value = 1 - this.g.env.light; u.uCool.value.copy(now.cool); u.uWarm.value.copy(now.warm); u.uContrast.value = now.contrast; u.uEdge.value = now.edge;
    this.grading.bright.uniforms.uFrom.value = lerp(0.75, 1.9, this.g.env.light);
  }

  // The drawn figure and a pack set down each take the light of the spot they are in.
  lightPeople(dt) {
    const w = this.g.world, p = this.person.group.position, lamps = [...this.fires, this.lamp];
    this.shade = lerp(this.shade ?? 0, Math.min(1, w.canopy(p.x, p.z) * 1.1), 1 - Math.exp(-dt * 4));
    lightFigure(this.person.light, { sky: this.sky, sun: this.sun, lamps }, SPOT.set(p.x, p.y + 1, p.z), this.shade, this.zoom / innerWidth, dt);
    for (const { group: g, t } of this.thingMeshes.values()) if (g.userData.light) lightFigure(g.userData.light, { sky: this.sky, sun: this.sun, lamps }, SPOT.set(t.x, g.position.y + 0.5, t.z), Math.min(1, w.canopy(t.x, t.z) * 1.1), this.zoom / innerWidth, dt);
  }

  // The shadow picture grows in steps, not with every turn of the wheel, so shadow edges hold still while zooming.
  shadowReach(need) {
    const steps = [18, 24, 32, 42];
    if (!this.reach || need > this.reach || need < this.reach * 0.68) { this.reach = steps.find(s => s >= need) || need; this.sun.shadow.radius = 3.4 * Math.sqrt(24 / this.reach); }
    return this.reach;
  }

  // Firelight falling out of an open window on to the ground outside: the light that is not in use stands in for it.
  windowGlow(fire, L) {
    if (!(fire.intensity > 0.01) || this.g.env.light > 0.7) return 0; const room = fire.userData.room; if (!room || !room.walls) return 0; let best = null, near = 1e9;
    for (const t of room.walls) if (isOpen(t)) { const [nx, nz] = outward(t, room), d = Math.hypot(t.x - fire.position.x, t.z - fire.position.z) - (nx * this.back.x + nz * this.back.z > 0 ? 3 : 0); if (d < near) { near = d; best = [t, nx, nz]; } } if (!best) return 0;          // the one turned towards us, for preference
    const [t, nx, nz] = best; shutIn(L, null); L.position.set(t.x + nx * 0.7, t.base + 1.35, t.z + nz * 0.7); L.distance = 7; L.intensity = fire.intensity * 0.55; return 1;
  }
  updateFires(dt) {
    let k = 0; const warm = [];
    const t = shared.uTime.value, wind = this.g.env.weather;
    for (const { group, t: th } of this.thingMeshes.values()) {
      if (th.type !== 'fire') continue;
      const f = th.fire, flame = group.userData.flame, lit = f.pieces.some(p => p.lit);
      const shown = group.userData.heat = lerp(group.userData.heat ?? f.heat, f.heat, 1 - Math.exp(-dt * 1.5)), size = lit ? clamp(Math.sqrt(shown / 9), 0.2, 1.5) : 0;
      flame.visible = size > 0;
      if (size) { flame.material.uniforms.uT.value = t; flame.material.uniforms.uH.value = clamp(f.heat / 9, 0.12, 1.3); const home = roomAt(this.g, th.x, th.z), tall = Math.min(home && home.lodge ? 0.85 : 9, 1.42 * size);          // under a low roof it is kept small
        flame.scale.set(0.95 * (0.4 + size * 0.6), tall, 1); flame.rotation.set(0, this.yaw, 0); flame.position.set(this.back.x * 0.10, 0.02 + tall * 0.48, this.back.z * 0.10); }          // it stands upright among the wood, so the nearest logs lie in front of it
      { const { coals, halo } = group.userData, u = coals.material.uniforms, hot = clamp(f.coals * (f.banked ? 0.10 : 0.42) + (lit ? 0.45 : 0), 0, 1), seen = group.userData.hot = lerp(group.userData.hot ?? hot, hot, 1 - Math.exp(-dt * 1.5)), day = this.g.env.light;
        coals.visible = f.everLit || lit || hot > 0; u.uT.value = t; u.uHot.value = seen; u.uLit.value = 0.12 + 1.2 * day; { const room = roomAt(this.g, th.x, th.z); halo.visible = seen > 0.02 && (!room || room === roomAt(this.g, this.g.p.x, this.g.p.z)); } halo.material.color.setRGB(1.0, 0.27, 0.04).multiplyScalar(seen * (0.52 - 0.30 * day) * (0.92 + 0.08 * Math.sin(t * 1.7)));
        // The ground around it thaws, and stays bare until new snow covers it.
        const far = lit || hot > 0.3 ? clamp(1.0 + 0.42 * Math.sqrt(Math.max(0, shown)), 1.2, 2.7) : 0, was = this.thawed.get(th.id), r = was === undefined ? far : far > was ? was + (far - was) * (1 - Math.exp(-dt * 0.25)) : Math.max(far, was - (this.snowShown || 0) * dt * 0.012);
        this.thawed.set(th.id, r); if (r > 0.05 && warm.length < 4 && Math.hypot(th.x - this.focus.x, th.z - this.focus.z) < 60) warm.push([th.x, th.z, r, lit ? clamp(shown / 9, 0.25, 1) : hot * 0.3]); }
      if (k < 2 && (lit || f.coals > 0.4)) {
        const L = this.fires[k++], breath = (noise(t * 2.1, 3.7, 1) - 0.5) * 0.2 + (noise(t * 5.3, 9.1, 2) - 0.5) * 0.12, flick = 1 + breath;
        L.position.set(th.x, th.y + 1.5 + size * 0.5, th.z); group.userData.glow = lerp(group.userData.glow ?? 0, this.look.fire * (lit ? 0.3 + clamp(shown / 9, 0, 1.6) * 1.2 : f.coals * 0.04), 1 - Math.exp(-dt * 3)); L.intensity = group.userData.glow * flick; L.distance = 14 + size * 13; const room = roomAt(this.g, th.x, th.z); shutIn(L, room, room && roofShare(room.roof) >= 1);
      }
      if (f.smoke > 0.15 && Math.random() < dt * (2 + f.smoke * 3)) {
        const s = this.smoke.find(q => q.life <= 0);
        if (s) { s.life = s.max = 3.2 + Math.random() * 1.6; s.s.visible = true; s.s.position.set(th.x + (Math.random() - 0.5) * 0.2, th.y + 0.6 + size * 0.7, th.z); s.thick = clamp(0.24 + f.smoke * 0.11, 0, 0.55); s.v = [shared.uGust.value.x * wind.wind * 0.13, shared.uGust.value.y * wind.wind * 0.13]; s.calm = this.g.calm.get(th.id) ?? 1; s.ph = Math.random() * 6;
          const over = roomAt(this.g, th.x, th.z), shut = over && over.roof && over.roof.vent && roofShare(over.roof) >= 1; if (shut) { s.s.position.set(over.x, over.roof.base + 2.5 + Math.min(over.w, over.d) * 0.21, over.z); s.calm = 1; } /* out through the smoke hole */
          const gaps = over && over.walls && roofShare(over.roof) >= 1 ? over.walls.filter(isOpen) : []; if (gaps.length && Math.random() < 0.2 + 0.1 * gaps.length) { const q = gaps[Math.floor(Math.random() * gaps.length)], [nx, nz] = outward(q, over); s.s.position.set(q.x + nx * 0.25, q.base + 1.45, q.z + nz * 0.25); s.thick *= 0.6; } /* and some of it by a window */ }
      }
    }
    k = drawBlaze(this, dt, k);
    if (k === 1) k += this.windowGlow(this.fires[0], this.fires[1]);
    for (; k < 2; k++) this.fires[k].intensity = 0;
    const dry = rooms(this.g).filter(r => r.square && roofShare(r.roof) >= 1).sort((a, b) => Math.hypot(a.x - this.focus.x, a.z - this.focus.z) - Math.hypot(b.x - this.focus.x, b.z - this.focus.z)); season.uFloor.value.forEach((v, i) => (dry[i] ? v.set(dry[i].x, dry[i].z, dry[i].w / 2 - (dry[i].round ? 0.12 : 0), dry[i].round ? -1 : dry[i].d / 2) : v.set(0, 0, 0, 0)));
    season.uHearth.value.forEach((h, i) => (warm[i] ? h.set(...warm[i]) : h.set(0, 0, 0, 0)));
    const camp = [...[...this.thingMeshes.values()].map(m => ({ x: m.t.x, z: m.t.z, r: TROD[m.t.type] })), ...rooms(this.g).filter(r => !r.lodge && r.tiles).map(r => ({ x: r.x, z: r.z, r: Math.hypot(r.w, r.d) / 2 + 1.6 }))].filter(m => m.r && Math.hypot(m.x - this.focus.x, m.z - this.focus.z) < 60).sort((a, b) => Math.hypot(a.x - this.focus.x, a.z - this.focus.z) - Math.hypot(b.x - this.focus.x, b.z - this.focus.z));
    shared.uTrod.value.forEach((v, i) => (camp[i] ? v.set(camp[i].x, camp[i].z, camp[i].r, 0) : v.set(0, 0, 0, 0)));
    const shade = 0.065 + 0.675 * this.g.env.light;
    for (const s of this.smoke) if (s.life > 0) {
      s.life -= dt; const u = 1 - s.life / s.max;
      // It goes straight up on a still day, and leans over and tears away when the wind gets up.
      const drag = (0.35 + 1.1 * u) * (0.7 + 0.7 * (this.gust || 0)) * lerp(s.calm, 1, smooth(0.15, 0.6, u)), curl = Math.sin(t * 1.9 + s.ph) * 0.16; s.s.position.x += (s.v[0] * drag + curl) * dt; s.s.position.z += (s.v[1] * drag - curl * 0.6) * dt; s.s.position.y += dt * (1.15 - u * 0.5) * (1 - 0.45 * smooth(2, 10, wind.wind));
      s.s.scale.set(0.3 + u * 1.15, 0.5 + u * 1.9, 1); s.s.material.rotation = Math.sin(s.ph) * 0.5 + (s.ph - 3) * u * 0.25; s.s.material.opacity = s.thick * Math.sin(Math.PI * Math.min(1, u * 1.05 + 0.05)); s.s.material.color.setRGB(shade * 0.72, shade * 0.67, shade * 0.57);
      if (s.life <= 0) s.s.visible = false;
    }
  }
}
