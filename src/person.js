// The character: a jointed figure, moved by what they are doing.
import * as THREE from 'three';
import { hunched } from './alive.js';
import { overhead, clearance, bendUnder, roomBeside, higher } from './stoop.js';
import { CLOTHES } from './body.js';
import { lashed } from './carry.js';
import { lengthOf } from './fallen.js';
import { tucked, wornClothes } from './worn.js';
import { Kneeling } from './kneel.js';
import { Moves, stride, swing } from './moves.js';
import { endOf, face, mix, reach, way } from './limbs.js';
import { Real, bendBack } from './real.js';
import { WEAR, drawPack, flatPaint, newLight, outline } from './figure.js';

const ease = (a, b, k) => a + (b - a) * k;

const LAYERS = { jacket: [0.118, 0.05, 0.03], sweater: [0.13, 0.12, 0.075], shirt: [0.062, 0.075, 0.09], under: [0.30, 0.255, 0.185] };

// How he lies. The rest of the way there he is sitting.
const LIE = { lL: 0.7, lR: 0.5, kL: 1.0, kR: 0.85, aL: -0.16, aR: -0.1, eL: 0.12, eR: 0.16, sL: 0.16, sR: -0.16, lean: 0.2, head: 0 };
const near = a => Math.atan2(Math.sin(a), Math.cos(a));          // the same angle, the short way round
const AT = new THREE.Vector3();
const FOLD = { d: new THREE.Vector3(), e: new THREE.Vector3(), x: new THREE.Vector3(), y: new THREE.Vector3(), z: new THREE.Vector3(), q: new THREE.Quaternion(), m: new THREE.Matrix4() };
const smooth = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

// Colours of what can be rolled up on the pack's straps.
export const ROLLS = { bag: [0.05, 0.13, 0.18], blanket: [0.25, 0.045, 0.03], tarp: [0.21, 0.17, 0.08] };

// Only what is really carried shows on the pack: a roll lashed to the straps, or none.
export function packShows(items) {
  const roll = items.find(s => lashed(s) && ROLLS[s.id]);
  return { bedroll: !!roll, ...(roll ? { rollTone: ROLLS[roll.id] } : {}) };
}

// What the load does to him: load runs from nothing to heavy, crush from there to the most he can lift.
const laden = g => { const lb = g.env.load || 0, w = g.who; return { load: Math.min(1, lb / w.heavyLb), crush: Math.max(0, Math.min(1, (lb - w.heavyLb) / (w.maxLb - w.heavyLb) + (lb > w.heavyLb ? 0.35 : 0))) }; };

export class Person {
  // who: which of the five (people.js). Everyone is built on the same joints, 1.88 m tall, and then drawn at their own size. So the poses are worked out in the Builder's metres, and size turns those into real ones.
  constructor(scene, art, props, who = {}) {
    this.size = who.size || 1; this.room = who.room || 1.17; this.tones = { ...LAYERS, ...who.tones }; this.group = new THREE.Group(); this.group.scale.setScalar(this.size); this.body = new THREE.Group(); this.group.add(this.body);
    const all = [], mats = {}, joints = {}, { nodes, roots, joints: bent } = art.builder, light = this.light = newLight();
    const paint = p => { if (!mats[p.mat]) { mats[p.mat] = flatPaint(p.tone, light, WEAR[p.mat]); mats[p.mat].vertexColors = p.mat in WEAR || p.mat === 'beard'; } return mats[p.mat]; };          // soft darkness in the creases comes with the shape
    // One body that bends at its joints. The joints keep their names, and the poses below turn them.
    const bones = nodes.map(n => { const o = new THREE.Bone(); o.name = n.name; o.position.set(...n.at); return (joints[n.name] = o); });
    nodes.forEach((n, i) => n.kids.forEach(k => bones[i].add(bones[k])));
    roots.forEach(i => this.body.add(bones[i]));
    // Joints the model came without: the upper back, a shoulder on each side, and the neck. They start at the same point as the torso, so what hangs on them keeps its place.
    const more = (name, on, kids) => { const o = joints[name] = new THREE.Bone(); o.name = name; on.add(o); for (const k of kids) o.add(k); return o; }, chest = this.chest = more('chest', joints.torso, [...joints.torso.children]);
    this.clavs = [more('collar_L', chest, [joints.upper_arm_L]), more('collar_R', chest, [joints.upper_arm_R])]; this.nape = more('neck', chest, [joints.head]); this.body.updateMatrixWorld(true);
    const lower = bent.findIndex(i => nodes[i].name === 'torso'), bend = (o, skeleton) => { bendBack(o.geometry, lower, bent.length, joints.hips.position.y + joints.torso.position.y); o.frustumCulled = false; this.body.add(o); o.bind(skeleton, new THREE.Matrix4()); return o; }, skeleton = new THREE.Skeleton([...bent.map(i => bones[i]), chest, ...this.clavs, this.nape]);
    for (const n of nodes) for (const p of n.parts) if (p.mat !== 'straps') { const o = bend(new THREE.SkinnedMesh(p.geo, paint(p)), skeleton); o.castShadow = o.receiveShadow = true; all.push(o); }
    // Pack straps lie on the coat he really wears.
    const straps = nodes.flatMap(n => n.parts).find(p => p.mat === 'straps'), hung = joints.pack_mount.position, carried = { ...art.pack, nodes: art.pack.nodes.map(n => (n.name === 'straps_worn' ? { ...n, parts: n.parts.map(p => ({ ...p, geo: straps.geo.clone().translate(-hung.x, -hung.y - joints.torso.position.y - joints.hips.position.y, -hung.z) })) } : n)) };
    this.worn = drawPack(carried, light, { straps_loose: false }); joints.pack_mount.add(this.worn.group); for (const o of [...this.worn.parts.straps_worn.children]) { o.removeFromParent(); this.worn.meshes.splice(this.worn.meshes.indexOf(o), 1); this.straps = bend(new THREE.SkinnedMesh(straps.geo, o.material), skeleton); this.straps.castShadow = this.straps.receiveShadow = true; all.push(this.straps); } all.push(...this.worn.meshes);          // the straps give with his shoulders
    this.pack = this.worn.group; this.coat = mats.jacket; this.layers = mats; this.skin = mats.skin; this.below = {}; for (const n in mats) if (/trous|pant|leg|jean/i.test(n)) this.below[n] = { m: mats[n], dry: mats[n].color.clone() }; this.leather = mats.boots; if (mats.boots) mats.boots.userData.dry = mats.boots.color.clone(); this.mats = Object.keys(mats); this.torso = joints.torso; this.head = joints.head; this.feet = [joints.foot_L, joints.foot_R];
    this.armL = [joints.upper_arm_L, joints.forearm_L]; this.armR = [joints.upper_arm_R, joints.forearm_R];
    this.hands = [joints.hand_L, joints.hand_R];
    this.legL = [joints.thigh_L, joints.shin_L]; this.legR = [joints.thigh_R, joints.shin_R];
    // The axe model stands on its handle; in the hand it points forward with the edge down.
    this.axe = new THREE.Group(); joints.hand_R.add(this.axe);
    this.axe.matrixAutoUpdate = false; this.axe.matrix.makeBasis(new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(-1, 0, 0)).setPosition(0, -0.075, -0.12);
    art.models.axe.forEach(p => { const o = new THREE.Mesh(p.geo, paint(p)); o.castShadow = o.receiveShadow = true; this.axe.add(o); all.push(o); });

    // Where something still hides the character, a soft outline shows through.
    const ghost = new THREE.MeshBasicMaterial({ color: 0xffe2b0, transparent: true, opacity: 0.2, depthFunc: THREE.GreaterDepth, depthWrite: false, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.ReplaceStencilOp });
    const finish = o => {
      o.renderOrder = 3;
      const s = o.isSkinnedMesh ? bend(new THREE.SkinnedMesh(o.geometry, ghost), skeleton) : new THREE.Mesh(o.geometry, ghost); s.renderOrder = 5; if (!o.isSkinnedMesh) o.add(s);
      return [o, s, ...(this.worn.meshes.includes(o) ? [] : [outline(o, this.body, light)])];
    };
    const done = all.map(finish); this.strapParts = done.filter(([o]) => o === this.straps).flat(); this.mount = new THREE.Vector3(hung.x, hung.y + joints.torso.position.y + joints.hips.position.y, hung.z); this.hatParts = done.filter(([o]) => o.material === mats.hat).flat(); this.hairParts = done.filter(([o]) => mats.beard && o.material === mats.beard).flat(); this.cut = {}; for (const n of ['jacket', 'sweater', 'shirt', 'under', 'pants', 'boots', 'socks']) this.cut[n] = done.filter(([o]) => o.material === mats[n]).flat();
    // Winter clothes are made the first time he puts them on.
    this.dress = wornClothes(skeleton.bones, all.find(o => o.material === this.coat).geometry, light, (geo, m) => { const o = bend(new THREE.SkinnedMesh(geo, m), skeleton); o.castShadow = o.receiveShadow = true; return finish(o); });
    // What is held in the arms, drawn small against the chest. When sitting or lying, the pack stands alongside.
    this.props = props; this.held = new THREE.Group(); this.held.position.set(0, 0.2, 0.3); this.held.scale.setScalar(0.72); this.chest.add(this.held); this.heldAs = '';
    this.beside = null; this.packAs = '';
    this.pose = {}; this.kneeling = new Kneeling(this); this.moves = new Moves(this); this.joints = skeleton.bones; this.real = new Real(this); this.rest = [this.legL[0].parent, this.armL[0], this.armR[0], joints.pack_mount].map(o => [o, o.position.clone()]); this.kneeling.home = this.legL[0].parent.position.z;
    this.phase = 0;
    scene.add(this.group);
  }

  /** Hat and hair go under the hood while it is up. */
  under(hood) {
    if (hood === !!this.hooded) return; this.hooded = hood;
    for (const o of [...this.hatParts, ...this.hairParts]) { const own = o.userData.bare ||= o.geometry; if (hood) o.userData.tucked ||= tucked(own, this.hairParts.includes(o)); o.geometry = hood ? o.userData.tucked : own; }
  }
  /** Straps let out by k, to lie over thicker clothes. */
  loosen(k) {
    if (k === (this.let ?? 1)) return; this.let = k; const at = this.mount;
    for (const o of this.strapParts) {
      const own = o.userData.fits ||= { 1: o.geometry }; if (!own[k]) { const g = own[k] = own[1].clone(), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, at.x + (p.getX(i) - at.x) * k, at.y + (1 - k) * 0.04 + (p.getY(i) - at.y) * (1 + (k - 1) * 0.3), at.z + 0.14 * (1 - k) + (p.getZ(i) - at.z) * k); }
      o.geometry = own[k];
    }
  }
  // Between the two ways of moving he goes from the pose he was in to the next one, not in one jump.
  before() { this.were ||= [this.group, this.body, ...this.joints].map(o => ({ o, p: o.position.clone(), q: o.quaternion.clone() })); for (const w of this.were) { w.p.copy(w.o.position); w.q.copy(w.o.quaternion); if (this.wasReal || this.change || this.stale) w.o.rotation.set(0, 0, 0); } this.stale = !!this.wasReal || !!this.change; /* the poses below turn some joints about one axis only */ }
  after(g, real, dt) {
    // What is left between the two poses at the moment of the change wears off, on top of whatever he does next.
    if (this.wasReal !== undefined && this.wasReal !== real) { this.change = 1; for (const w of this.were) { w.dp = w.p.clone().sub(w.o.position); w.dq = w.q.clone().multiply(w.o.quaternion.clone().invert()); if (w.dq.w < 0) w.dq.set(-w.dq.x, -w.dq.y, -w.dq.z, -w.dq.w); } } this.wasReal = real;
    const low = this.kneeling.u > 0; this.soles = ease(this.soles || 0, low || this.change ? 1 : 0, 1 - Math.exp(-dt * 14)); if (this.soles < 0.01) return;
    if (this.change) { this.change = Math.max(0, this.change - dt / (this.as === 'chop' ? 0.2 : 0.35)); const k = this.change * this.change * (3 - 2 * this.change), q = new THREE.Quaternion(); for (const w of this.were) { if (w.o !== this.group) w.o.position.addScaledVector(w.dp, k); w.o.quaternion.premultiply(q.identity().slerp(w.dq, k)); } }
    // On the way, and while he gets down and up again, his feet stay on top of the ground.
    const G = this.group, hips = this.legL[0].parent; G.updateMatrixWorld(true); const base = this.body.matrix.clone().multiply(hips.matrix), inv = base.clone().invert(), v = new THREE.Vector3();
    [this.legL, this.legR].forEach(([thigh, shin], i) => {
      const foot = this.feet[i]; let deep = 0; for (const z of [-0.06, 0.05, 0.16]) { foot.localToWorld(v.set(0, -0.095, z)); deep = Math.max(deep, g.world.height(v.x, v.z) - v.y); } deep = (deep / this.size - 0.008) * this.soles; if (deep < 0.001) return;
      const to = endOf(base, thigh, shin, foot), knee = shin.position.clone().applyMatrix4(thigh.matrix), turn = new THREE.Quaternion().setFromRotationMatrix(way(base.clone().multiply(thigh.matrix).multiply(shin.matrix).multiply(foot.matrix))); to.y += deep; to.applyMatrix4(inv);
      reach(thigh, shin, foot, to, knee.sub(thigh.position.clone().lerp(to, 0.52)), 1, 1); face(base, thigh, shin, foot, turn, 1);
    });
  }
  update(g, y, dt) {
    this.before();
    const p = g.p, a = g.current, work = a && a.phase === 'work' && a.time > 0, off = g.body.off;
    this.phase += dt;
    const top = off.jacket ? (off.sweater ? (off.shirt ? 'under' : 'shirt') : 'sweater') : 'jacket';
    { this.coat = this.layers[top]; const on = { [top]: 1, pants: top !== 'under', boots: !off.boots, socks: off.boots }; for (const n in this.cut) for (const o of this.cut[n]) o.visible = !!on[n]; }
    this.coat.color.setRGB(...this.tones[top]); this.skin.userData.wear.value = g.asleep ? WEAR.asleep : WEAR.skin;
    // Wet cloth is darker. His trousers take their water from the shirt they are worn with, and from wading.
    const soak = top === 'under' ? g.body.under || 0 : Math.min(1, g.body.worn[top] / (CLOTHES[top].hold * 0.6)), legs = Math.min(1, Math.max(soak * 0.8, g.body.feet * 0.7));
    this.coat.color.multiplyScalar(1 - 0.42 * soak);
    const on = g.body.wear || {}, wet = id => (on[id] ? on[id].wet || 0 : 0);
    for (const id of ['parka', 'furmitts', 'hood']) this.dress(id, !!on[id], wet(id));
    this.under(!!on.hood);
    this.dress('vest', !!on.vest && !on.parka, wet('vest'));      // under the parka it can't be seen
    this.dress('mitts', !!on.mitts && !on.furmitts, wet('mitts')); this.dress('liners', !!on.liners && !off.boots, wet('liners'));
    for (const n in this.below) (off.shirt ? this.below[n].m.color.setRGB(...LAYERS.under) : this.below[n].m.color.copy(this.below[n].dry)).multiplyScalar(1 - 0.36 * legs);
    const t = this.phase;
    // Joint angles for this moment. Positive swings the limb forward.
    let q = { y: 0, lean: 0.03, roll: 0, twist: 0, head: 0, aL: 0.1, aR: 0.02, eL: 0.18, eR: 0.13, lL: 0, lR: 0, kL: 0.02, kR: 0.02, sL: -0.1, sR: 0.1, cross: 0 };
    // Lying down goes by way of sitting, and so does getting up again.
    this.down = Math.min(1, Math.max(0, (this.down ?? (g.lying ? 1 : 0)) + (g.lying ? dt / 1.6 : -dt / (g.moving ? 0.4 : 0.8))));
    const back = smooth((this.down - 0.35) / 0.65);
    const seat = a && a.time > 0 && (work || !a.at) && !g.lying && !g.plight && (a.pose === 'craft' || a.pose === 'strum');      // evening work is done sitting down
    // Where the roof is too low even for a bent back he goes on hands and knees.
    const over = g.plight ? [] : overhead(g, p.x, p.z), aside = over.length && !g.lying ? higher(g, over, p.x, p.z, y) : { x: 0, z: 0 }, near = this.aside ||= { x: 0, z: 0 }, slow = 1 - Math.exp(-dt * 6); near.x += (aside.x - near.x) * slow; near.z += (aside.z - near.z) * slow;
    const px = p.x + near.x, pz = p.z + near.z, room = over.length ? clearance(g, over, px, pz) - y : 9; this.creeps = room < (this.creeps ? 1.4 : 1.3);
    let what = g.plight ? g.plight.pose : g.lying || back > 0.02 ? 'lie' : g.sitting || seat ? 'sit' : g.moving ? 'walk' : work ? a.pose || 'stand' : 'stand';
    if (this.creeps && ['walk', 'stand', 'reach', 'kneel'].includes(what)) what = 'crawl';
    this.moves.walk(what === 'walk' ? g.moving / this.size : 0, dt); this.step = this.moves.landed;
    if (what === 'walk') { const { load, crush } = laden(g); q = { ...q, ...stride(this.moves.at, g.moving / this.size, load, crush) };          // his feet are placed on the ground in moves.js
    } else if (what === 'chop') {
      const u = (t * 0.62) % 1, { h, jolt } = swing(this.moves.beat = u), tree = this.moves.tree(a);
      q = { ...q, lean: mix(tree ? 0.34 : 0.72, -0.04, h), twist: tree ? mix(0.22, -0.5, h) : mix(-0.04, -0.12, h), y: mix(tree ? -0.09 : -0.15, -0.04, h) - jolt * 0.012, aL: 1, aR: 1, eL: 0.4, eR: 0.4, head: mix(tree ? 0 : -0.18, 0.1, h) };
      this.strike = u > 0.745 && this.lastU <= 0.745; this.lastU = u;
    } else if (what === 'reach') {
      const u = Math.sin(t * 1.3); q = { ...q, lean: 0.07 + u * 0.03, twist: Math.sin(t * 0.9) * 0.07, y: -0.03, aL: 1.6, aR: 1.6, eL: 0.7, eR: 0.7, head: -0.12 + u * 0.03 };
    } else if (what === 'throw') {                              // the arm goes back slowly and comes over at the end
      const u = a.spent || 0, b = smooth(u / 0.6), o = smooth((u - 0.78) / 0.2);
      q = { ...q, lean: -0.1 * b + 0.42 * o, twist: -0.55 * b + 1.0 * o, lL: 0.3, lR: -0.3, kL: 0.15, kR: 0.2, aL: 0.9 * b * (1 - o), eL: 0.3, aR: 0.1 + 2.7 * b - 1.6 * o, eR: 1.5 * b * (1 - o) + 0.15, sR: 0.25 * b };
    } else if (what === 'draw') {
      const b = smooth((a.spent || 0) / 0.6); q = { ...q, twist: -0.75 * b, lL: 0.14, lR: -0.16, aL: 1.5 * b, eL: 0.05, sL: 0.5 * b, aR: 1.45 * b, eR: 2.1 * b, sR: 0.35 * b, head: -0.02 };
    } else if (what === 'look') q = { ...q, twist: Math.sin(t * 0.8) * 0.4, lean: 0.06, head: -0.06, aR: 1.9, eR: 1.9, sR: 0.2 };
    else if (what === 'flail') {                                  // in the water to the chest, arms reaching for anything
      const u = Math.sin(t * 7), v = Math.cos(t * 6.1);
      q = { ...q, y: -0.92 + u * 0.05, lean: 0.35 + v * 0.12, roll: u * 0.2, twist: v * 0.4, head: -0.45, lL: 0.9 + u * 0.4, lR: 0.7 - u * 0.4, kL: 1.3, kR: 1.2, aL: 1.7 + u * 0.7, aR: 1.7 - v * 0.7, eL: 0.4, eR: 0.5, sL: -0.5, sR: 0.5 };
    } else if (what === 'slide') {                              // on his back, heels first
      const u = Math.sin(t * 9); q = { ...q, y: -0.72, lean: -0.55, twist: u * 0.12, head: 0.3, lL: 1.35, lR: 1.1 + u * 0.12, kL: 0.5, kR: 0.75, aL: 0.5 + u * 0.3, aR: 0.4 - u * 0.3, eL: 0.4, eR: 0.4, sL: -0.9, sR: 0.9 };
    } else if (what === 'sit' || what === 'lie') {
      q = { ...q, y: -0.7, lean: 0.22 + Math.sin(t * 0.9) * 0.012, lL: 2.05, lR: 1.92, kL: 1.95, kR: 1.8, aL: 0.95, aR: 0.8, eL: 0.75, eR: 0.8, sL: -0.1, sR: 0.1, head: 0.12 };
      // On a log he sits like on a stool. On the ground he crosses his legs.
      if (what === 'sit') { const top = this.perch(g, px, pz); if (top) Object.assign(q, { y: top / this.size + 0.1 - this.legL[0].parent.position.y - this.legL[0].position.y, lL: 1.55, lR: 1.42, kL: 1.5, kR: 1.3 }); else q.cross = 1; }
      if (seat) {
        const u = Math.sin(t * 4.1), v = Math.sin(t * 2.3), play = a.pose === 'strum';
        Object.assign(q, play ? { lean: 0.1 + v * 0.02, head: 0.2 + v * 0.05, aL: 0.95 + v * 0.05, sL: 0.42, eL: 1.15 + Math.sin(t * 1.3) * 0.12, aR: 0.6 + u * 0.05, eR: 1.3 + u * 0.14, sR: 0.05 } : { lean: 0.26, head: 0.3, aL: 0.8 + v * 0.05, eL: 1.1 + u * 0.08, sL: -0.16, aR: 0.8 - u * 0.1, eR: 1.1 + v * 0.12, sR: 0.16 });
      }
      if (what === 'lie') for (const n in LIE) if (!/^[lk][LR]$/.test(n)) q[n] += (LIE[n] - q[n]) * back;
      if (what === 'lie' && g.has('robe')) Object.assign(q, { aL: q.aL * (1 - back), aR: q.aR * (1 - back), eL: ease(q.eL, 0.12, back), eR: ease(q.eR, 0.12, back), sL: ease(q.sL, 0.04, back), sR: ease(q.sR, -0.04, back) });      // arms under the robe
    }
    else { const br = Math.sin(t * 1.5) * 0.015; const { load, crush } = laden(g); Object.assign(q, { lL: 0.1 + crush * 0.12, lR: -0.07 + crush * 0.12, kL: 0.1 + crush * 0.24, kR: 0.02 + crush * 0.24, y: -crush * 0.04, head: -load * 0.06 - crush * 0.1 }); q.lean += br + load * load * 0.17 + crush * 0.2; if (g.body.shiver > 40) q.twist = Math.sin(t * 38) * 0.025, q.aL = 0.7, q.aR = 0.7, q.eL = 1.7, q.eR = 1.7, q.sL = -0.35, q.sR = 0.35; }

    if ((what === 'walk' || what === 'stand') && g.pack.some(s => s.in === 'arms')) Object.assign(q, { aL: 0.55, aR: 0.55, eL: 1.15, eR: 1.15, sL: -0.18, sR: 0.18 });

    // The cold shows: shoulders up, head down, arms drawn in, and shaking when it is bad.
    this.cold = ease(this.cold ?? hunched(g.body), hunched(g.body), Math.min(1, dt * 0.8));
    if (this.cold > 0.02 && what !== 'lie') {
      const h = this.cold, idle = what === 'stand' || what === 'sit'; q.lean += 0.2 * h; q.head += 0.24 * h; q.y -= 0.03 * h;
      if (idle || what === 'walk') { const k = h * (idle ? 1 : 0.7), arms = { aL: 0.62, aR: 0.62, eL: 1.75, eR: 1.75, sL: -0.34, sR: 0.34 }; for (const n in arms) q[n] = ease(q[n], arms[n], k); }
      q.twist += Math.sin(t * 34) * 0.022 * smooth((h - 0.45) / 0.4);
    }

    // Under a low roof his arms stay down too.
    const free = over.length ? clearance(g, over, px + Math.sin(p.dir) * 0.3, pz + Math.cos(p.dir) * 0.3) - y : 9;
    if (free < 2.7) { const most = Math.max(0.9, 1.25 + (free - 1.9) * 1.1); q.aL = Math.min(q.aL, most); q.aR = Math.min(q.aR, most); if (what === 'chop' || what === 'throw') q.eL = Math.min(q.eL, 0.5), q.eR = Math.min(q.eR, 0.5); }

    // Everything he starts, he starts gently.
    const low = what === 'sit' || what === 'lie', as = low ? 'low' : what; this.since = as === this.as ? this.since + dt : 0; this.as = as;
    const k = Math.min(1, dt * (what === 'chop' ? 45 : what === 'walk' || g.plight ? 18 : 9)) * (g.plight ? 1 : smooth(this.since / (what === 'walk' ? 0.25 : 0.4))), P = this.pose;
    for (const n in q) P[n] = P[n] === undefined ? q[n] : ease(P[n], q[n], k);
    this.group.position.set(px, y - (g._cover && g._cover.bank < -0.2 && !g.onLog ? 0.12 : 0), pz);
    this.group.rotation.y = p.dir;
    this.body.rotation.x = 0; this.body.position.set(0, P.y, 0);
    this.torso.rotation.set(P.lean, P.twist, P.roll); this.head.rotation.x = P.head;
    // Head and shoulders share a turn toward what he is looking at.
    const neck = what === 'stand' || what === 'sit' || (g.glance && what === 'walk') ? this.neck || 0 : 0; this.turned = ease(this.turned || 0, neck, Math.min(1, dt * 9)); this.head.rotation.y = Math.max(-1.1, Math.min(1.1, this.turned * 0.65)); this.torso.rotation.y += this.turned * 0.3;
    this.armL[0].rotation.set(-P.aL, 0, P.sL); this.armR[0].rotation.set(-P.aR, 0, P.sR);
    this.armL[1].rotation.x = -P.eL; this.armR[1].rotation.x = -P.eR;
    this.legL[0].rotation.set(-P.lL, 0, 0); this.legR[0].rotation.set(-P.lR, 0, 0); this.legL[1].rotation.x = P.kL; this.legR[1].rotation.x = P.kR;
    const real = ['walk', 'stand'].includes(what) && !over.length && !back && !this.kneeling.u && !g.plight;
    if (real) {          // walking and standing, he moves as real people do
      const { load, crush } = laden(g); this.real.update(g, y, dt, what, load, crush); this.step = this.real.step; this.moves.arms = 0; this.moves.legs = 1;          // the next job starts with free hands
    } else {
    this.real.fresh = true; for (const o of [this.chest, ...this.clavs, this.nape]) o.rotation.set(0, 0, 0), o.position.set(0, 0, 0); this.legL[0].parent.rotation.set(0, 0, 0); this.rest.forEach(([o, at]) => o.position.copy(at));
    this.kneeling.clear(); this.duck(g, what === 'crawl' ? [] : over, low ? 'low' : 'up', back, dt);
    this.plant(g, y); if (P.cross > 0.01) this.fold(g, y, P.cross); if (back) this.recline(back);
    if (this.wasReal) {          // the older poses set off from where he stands now
      const turned = [...this.legL, ...this.legR, ...this.feet].map(o => [o, o.quaternion.clone()]), at = this.body.position.clone(); this.moves.free = 9; this.moves.update(g, y, 0.2, 'stand', false); this.body.position.copy(at); for (const [o, q] of turned) o.quaternion.copy(q);
    }
    this.moves.free = over.length ? Math.min(...[0, 0.3, 0.55].map(d => clearance(g, over, px + Math.sin(p.dir) * d, pz + Math.cos(p.dir) * d))) - y : 9; this.moves.free /= this.size; /* the lowest roof between him and his hands */ this.moves.update(g, y, dt, what, seat);
    this.kneeling.update(g, y, dt, what === 'kneel' || what === 'saw' || what === 'crawl', what === 'crawl');
    }
    this.after(g, real, dt);
    this.axe.visible = what === 'chop' && (g.has('axe') || g.has('hatchet'));
    const worn = !g.bag, rest = g.lying || g.sitting || seat || back > 0.02;
    this.pack.visible = worn && !rest; for (const o of this.strapParts) o.visible = this.pack.visible; this.loosen(on.parka ? 1.2 : on.vest ? this.room : 1);          // straps lie over the vest
    const robe = g.has('robe') && g.stack('robe'); this.dress('shawl', !!robe && !g.moving && low && back < 0.12 && this.down < 0.3 && this.since > 0.25, robe ? robe.wet : 0); this.dress('cover', !!robe && back > 0.6, robe ? robe.wet : 0);
    this.carry(g, worn, rest, what); this.busy(g, seat && a.prop); this.tool(g, what === 'saw' ? 'saw' : what === 'kneel' && a.sound === 'carve' && ['knife', 'stoneknife', 'slateknife'].find(id => g.has(id)));
  }

  // Bend until head and pack are clear of the roof, wherever they really are. Sitting he only leans; on his feet his knees give as well.
  duck(g, over, how, back, dt) {
    const B = this.body, lean = this.torso.rotation.x, nod = this.head.rotation.x, y = B.position.y, legs = [this.legL, this.legR], was = legs.map(([a, b]) => [a.rotation.x, b.rotation.x]);
    if (!this.crown) {          // the top of his hat, and the top of the pack, each in the space of its own joint
      const top = (list, o, n) => { const v = new THREE.Vector3(), inv = o.matrixWorld.clone().invert(), all = []; for (const m of list) { const a = m.geometry.attributes.position; for (let i = 0; i < a.count; i++) all.push((m.isSkinnedMesh ? m.getVertexPosition(i, v) : v.fromBufferAttribute(a, i)).clone().applyMatrix4(m.matrixWorld).applyMatrix4(inv)); } const box = new THREE.Box3().setFromPoints(all), c = box.getCenter(new THREE.Vector3()), e = box.max; return n.map(([x, h, z]) => new THREE.Vector3(c.x + x * (e.x - c.x), c.y + h * (e.y - c.y), c.z + z * (e.z - c.z))); };
      this.group.updateMatrixWorld(true); this.crown = top(this.hatParts.filter(o => o.renderOrder === 3), this.head, [[0, 1.06, 0], [0, 0.8, 0.75], [0, 0.8, -0.85], [0.75, 0.75, 0], [-0.75, 0.75, 0]]);
      this.lid = top(this.worn.meshes, this.pack, [[0, 1, -0.9], [0, 1, 0.5]]);
    }
    // Where the roof comes down in front of him he squats instead of bowing into it.
    const px = this.group.position.x, pz = this.group.position.z, sx = Math.sin(g.p.dir) * 0.55, sz = Math.cos(g.p.dir) * 0.55, slope = over.length ? clearance(g, over, px - sx * 0.3, pz - sz * 0.3) - clearance(g, over, px + sx, pz + sz) : 0;
    const w = this.squat = ease(this.squat || 0, smooth((slope - 0.1) / 0.4), 1 - Math.exp(-dt * 9));
    const set = k => {
      const give = how === 'up' ? k : 0; this.torso.rotation.x = lean + ((how === 'low' ? 0.5 : how === 'crawl' ? 0.3 : 0.62) * (1 - w) - { up: 0.06, low: 0.35, crawl: 0 }[how] * w) * k; this.head.rotation.x = nod - (how === 'low' ? -0.1 : how === 'crawl' ? -0.5 : 0.3) * k * (1 - w) + 0.25 * k * w; B.position.y = y - (0.2 + 0.25 * w) * give - 0.3 * Math.max(0, give - 0.5) * (1 - w);
      legs.forEach(([a, b], i) => { a.rotation.x = was[i][0] - (0.62 + 0.3 * w - i * 0.1) * give; b.rotation.x = was[i][1] + (1.15 + 0.35 * w - i * 0.1) * give; });
    };
    const points = k => { set(k); return this.tops(how !== 'low'); };
    const want = back > 0.5 ? 0 : bendUnder(g, over, points, how === 'up' ? 2.1 : 1.1);
    this.bent = ease(this.bent || 0, want, 1 - Math.exp(-dt * (want > (this.bent || 0) ? 16 : 7))); set(Math.abs(this.bent - want) < 0.01 ? want : this.bent);
  }

  // Where the top of his hat and of his pack are now.
  tops(pack = true) {
    this.group.updateWorldMatrix(true, false); this.head.updateWorldMatrix(true, false); const out = this.crown.map(q => q.clone().applyMatrix4(this.head.matrixWorld));
    if (this.pack.visible && pack) { this.pack.updateWorldMatrix(true, false); out.push(...this.lid.map(q => q.clone().applyMatrix4(this.pack.matrixWorld))); }
    return out;
  }

  // How high the log or stump is that he sits on, or 0 on bare ground.
  perch(g, x, z) {
    for (const t of g.things) {
      if (t.type !== 'stump' && t.type !== 'trunk') continue; const dx = x - t.x, dz = z - t.z, d = Math.hypot(dx, dz); if (d < 0.4) return 0.31;
      if (t.type === 'trunk' && t.rounds > 0) { const k = dx * Math.sin(t.rot) + dz * Math.cos(t.rot); if (k > 0.5 && k < lengthOf(t) + 0.5 && Math.abs(dx * Math.cos(t.rot) - dz * Math.sin(t.rot)) < 0.35) return 0.27 * t.scale; }
    }
    return 0;
  }

  // Cross his legs: knees out and low, shins folded in, one ankle in front of the other. how: 0 as they were, 1 fully crossed.
  fold(g, y, how) {
    const w = g.world, p = g.p, big = this.size, sin = Math.sin(p.dir), cos = Math.cos(p.dir), hips = this.legL[0].parent.position, B = this.body.position, land = (x, z) => (w.height(p.x + (x * cos + z * sin) * big, p.z + (z * cos - x * sin) * big) - y) / big;
    [this.legL, this.legR].forEach(([thigh, shin], i) => {
      const side = Math.sign(thigh.position.x) || 1, A = shin.position.length(), hx = thigh.position.x, hy = B.y + hips.y + thigh.position.y, hz = hips.z + thigh.position.z;
      const kx = hx + side * A * 0.7, kz = hz + A * 0.7, knee = Math.max(-0.3, Math.min(0.5, (land(kx, kz) + 0.11 - hy) / A));
      const D = FOLD.d.set(side * 0.7, knee, 0.7).normalize(), ax = hx + D.x * A, ay = hy + D.y * A, az = hz + D.z * A, tz = hz + 0.36 + i * 0.13, tx = -side * 0.04;
      const E = FOLD.e.set(tx - ax, land(tx, tz) + 0.09 - ay, tz - az).normalize(), k = Math.acos(Math.max(-1, Math.min(1, E.dot(D))));
      const Z = FOLD.z.copy(D).multiplyScalar(E.dot(D)).sub(E).normalize(), Y = FOLD.y.copy(D).negate(), X = FOLD.x.crossVectors(Y, Z);
      thigh.quaternion.slerp(FOLD.q.setFromRotationMatrix(FOLD.m.makeBasis(X, Y, Z)), how); shin.rotation.x = ease(shin.rotation.x, k, how); this.feet[i].rotation.x = ease(this.feet[i].rotation.x, 0.45, how);
    });
  }

  // Lean back from sitting. He turns about his seat, which stays near the ground, and his legs stretch out as he goes.
  recline(back) {
    const B = this.body, seat = this.legL[0].parent.position.y, tip = back * 1.5;
    B.position.set(0, ease(B.position.y + seat, 0.2 + seat * Math.cos(1.5), back) - seat * Math.cos(tip), (0.75 - seat * Math.sin(1.5)) * back + seat * Math.sin(tip)); B.rotation.x = -tip;
    [[this.legL, LIE.lL, LIE.kL], [this.legR, LIE.lR, LIE.kR]].forEach(([[thigh, shin], l, k], i) => {
      thigh.rotation.x = ease(thigh.rotation.x, -l - 1.5, back) + tip; shin.rotation.x = ease(shin.rotation.x, k, back); this.feet[i].rotation.x *= 1 - back;
    });
  }

  // Keep knees, seat and boots on top of the ground, on slopes too: lift the body if a knee or the seat would sink,
  // then bend each leg until its sole rests on the land under it.
  plant(g, y) {
    const w = g.world, p = g.p, big = this.size, B = this.body.position, sin = Math.sin(p.dir), cos = Math.cos(p.dir), hips = this.legL[0].parent.position;
    this.feet[0].rotation.x = this.feet[1].rotation.x = 0;
    const land = (x, z) => (w.height(p.x + (x * cos + z * sin) * big, p.z + (z * cos - x * sin) * big) - y) / big;
    const turn = (v, a) => [v.y * Math.cos(a) - v.z * Math.sin(a), v.y * Math.sin(a) + v.z * Math.cos(a)];
    let lift = land(0, 0) + 0.13 - (B.y + hips.y + this.legL[0].position.y);
    const legs = [this.legL, this.legR];
    for (const [thigh, shin] of legs) {
      const [ky, kz] = turn(shin.position, thigh.rotation.x);
      lift = Math.max(lift, land(thigh.position.x, hips.z + thigh.position.z + kz) + 0.085 - (B.y + hips.y + thigh.position.y + ky));
    }
    if (lift > 0) B.y += lift;
    legs.forEach(([thigh, shin], i) => {
      const foot = this.feet[i], a = shin.position, b = foot.position, sole = hips.y + thigh.position.y + a.y + b.y;
      const hy = B.y + hips.y + thigh.position.y, hz = hips.z + thigh.position.z, [ly, lz] = turn(b, shin.rotation.x);
      const [ay, az] = turn({ y: a.y + ly, z: a.z + lz }, thigh.rotation.x), pitch = thigh.rotation.x + shin.rotation.x;
      const need = q => land(thigh.position.x, hz + az) + Math.max(sole * Math.cos(q) + 0.17 * Math.sin(q), sole * Math.cos(q) - 0.07 * Math.sin(q), 0.05) - (hy + ay);
      const sunk = need(pitch); if (sunk <= 0) return;
      const flat = Math.max(-0.7, Math.min(0.7, -pitch)) * Math.min(1, sunk / 0.06), up = Math.max(0, need(pitch + flat));
      const A = Math.hypot(a.y, a.z), C = Math.hypot(b.y, b.z), ty = ay + up, D = Math.min(A + C - 0.001, Math.max(0.2, Math.hypot(ty, az)));
      const k = Math.max(0, Math.acos(Math.max(-1, Math.min(1, (D * D - A * A - C * C) / (2 * A * C)))) + near(Math.atan2(a.z, a.y) - Math.atan2(b.z, b.y)));
      const [my, mz] = turn(b, k); let t = Math.atan2(az, ty) - Math.atan2(a.z + mz, a.y + my); t = near(t);
      thigh.rotation.x = t; shin.rotation.x = k; foot.rotation.x = pitch + flat - t - k;
    });
  }

  // What he is making or playing, in his hands.
  busy(g, id) {
    const s = id && g.stack(id), as = s ? id + (s.work || 0) + !!s.broke : ''; if (as === this.busyAs) return;
    this.busyAs = as; if (this.making) this.making.removeFromParent(); this.making = null; if (!s) return;
    const o = this.making = this.props.build({ type: 'inhand', id: 't1', item: id, of: s }), play = id === 'guitar';
    if (play) { o.rotation.set(Math.PI / 2 - 0.5, 0, 0.3, 'ZXY'); o.position.set(-0.03, 0.27, 0.31); } else { o.position.set(0, 0.17, 0.42); o.rotation.set(id === 'gblank' ? 0.5 : 0.15, id === 'gblank' ? 0.6 : 0, 0); }
    this.partOfHim(o); this.torso.add(o);
  }

  // It counts as part of him, so his see-through outline is not drawn over it.
  partOfHim(o) {
    o.traverse(m => { if (!m.isMesh) return; const was = m.material, own = m.material = was.clone(); own.onBeforeCompile = was.onBeforeCompile; own.customProgramCacheKey = was.customProgramCacheKey; own.stencilWrite = true; own.stencilRef = 1; own.stencilZPass = THREE.ReplaceStencilOp; });
  }

  // The saw or the knife he works with on his knees, in his right hand.
  tool(g, id) {
    if ((id || '') === (this.toolAs || '')) return;
    this.toolAs = id; if (this.inHand) this.inHand.removeFromParent(); this.inHand = null; if (!id) return;
    const o = this.inHand = this.props.build({ type: 'inhand', id: 't1', item: id, of: g.stack(id) || {} }), grip = id === 'saw' ? 0.14 : 0.1;
    o.matrixAutoUpdate = false; o.matrix.makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, -1, 0)).setPosition(0.03, -0.075, grip); this.partOfHim(o); this.hands[1].add(o);
  }

  carry(g, worn, rest, what) {
    this.worn.show(packShows(g.pack));
    const arms = g.pack.filter(s => s.in === 'arms'), busy = rest || !['walk', 'stand'].includes(what), as = busy ? '' : arms.map(s => s.id + s.n).sort().join();
    if (as !== this.heldAs) {
      this.heldAs = as; this.held.clear();
      if (as) {
        const by = {}; for (const s of arms) by[s.id] = (by[s.id] || 0) + s.n;
        const most = { boughs: 2, debris: 2, round: 2, thinlog: 3, split: 6, pole: 2, sticks: 2, twigs: 2, stone: 3 };
        this.held.add(this.props.build({ type: 'pile', id: 't1', items: Object.keys(by).map(id => ({ id, n: Math.min(by[id], most[id] || 1) })) }));
      }
    }
    const pk = worn && rest ? 'pack' + JSON.stringify(packShows(g.pack)) : '';
    if (pk !== this.packAs) {
      this.packAs = pk; if (this.beside) this.group.remove(this.beside);
      this.beside = pk ? this.props.build({ type: 'pack', id: 't1', items: g.pack }, this.light) : null;
      if (this.beside) { this.group.add(this.beside); this.besideAt = ''; }
    }
    // The pack goes where there is room for it: at his side, or behind him, but not through a wall or under a low edge.
    const here = this.beside && `${g.p.x.toFixed(1)},${g.p.z.toFixed(1)},${g.p.dir.toFixed(1)}`; if (this.beside && here !== this.besideAt) { this.besideAt = here; const [x, z] = roomBeside(g, [[-0.85, 0.1], [0.85, 0.1], [-0.6, -0.55], [0.6, -0.55], [0, -0.75], [-0.6, 0.6], [0.6, 0.6]]); this.beside.position.set(x / this.size, 0, z / this.size); }
    if (this.beside) { const at = this.beside.localToWorld(AT.set(0, 0, 0)); this.beside.position.y += (g.world.height(at.x, at.z) - at.y) / this.size; }
  }
}
