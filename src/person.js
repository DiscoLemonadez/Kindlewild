// The character: a jointed figure, moved by what they are doing.
import * as THREE from 'three';

const ease = (a, b, k) => a + (b - a) * k;

const LAYERS = { jacket: [0.23, 0.045, 0.022], sweater: [0.13, 0.12, 0.075], shirt: [0.17, 0.2, 0.25] };

// Colours of what can be rolled up on the pack's straps.
export const ROLLS = { bag: [0.05, 0.13, 0.18], blanket: [0.25, 0.045, 0.03], tarp: [0.21, 0.17, 0.08] };

export class Person {
  constructor(scene, art, props) {
    this.group = new THREE.Group(); this.body = new THREE.Group(); this.group.add(this.body);
    const all = [], mats = {}, joints = {}, { nodes, roots } = art.character;
    const material = p => (mats[p.mat] ||= new THREE.MeshLambertMaterial({ vertexColors: true, color: new THREE.Color().setRGB(p.tone[0], p.tone[1], p.tone[2]) }));
    const mesh = (p, parent) => { const o = new THREE.Mesh(p.geo, material(p)); o.castShadow = o.receiveShadow = true; parent.add(o); all.push(o); return o; };
    const build = (i, parent) => {
      const n = nodes[i], j = joints[n.name] = new THREE.Group();
      j.position.set(...n.at); parent.add(j); n.parts.forEach(p => { const o = mesh(p, j); if (p.mat === 'roll') this.roll = o; else if (p.mat === 'steel' && n.name === 'pack') this.hangs = o; }); n.kids.forEach(k => build(k, j));
    };
    const tall = new THREE.Group(); tall.scale.setScalar(1.055); this.body.add(tall);     // the model is 1.78 m, the Builder 1.88
    roots.forEach(i => build(i, tall));
    this.coat = mats.coat; this.pack = joints.pack; this.torso = joints.torso; this.head = joints.head;
    this.armL = [joints.upper_arm_L, joints.forearm_L]; this.armR = [joints.upper_arm_R, joints.forearm_R];
    this.legL = [joints.thigh_L, joints.shin_L]; this.legR = [joints.thigh_R, joints.shin_R];
    // The axe model stands on its handle; in the hand it points forward with the edge down.
    this.axe = new THREE.Group(); joints.hand_R.add(this.axe);
    this.axe.matrixAutoUpdate = false; this.axe.matrix.makeBasis(new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(-1, 0, 0)).setPosition(0, 0, -0.12);
    art.models.axe.forEach(p => mesh(p, this.axe));

    // Where something still hides the character, a soft outline shows through.
    const ghost = new THREE.MeshBasicMaterial({ color: 0xffe2b0, transparent: true, opacity: 0.2, depthFunc: THREE.GreaterDepth, depthWrite: false, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.ReplaceStencilOp });
    for (const o of all) {
      o.material.stencilWrite = true; o.material.stencilRef = 1; o.material.stencilZPass = THREE.ReplaceStencilOp;
      o.renderOrder = 3;
      const s = new THREE.Mesh(o.geometry, ghost); s.renderOrder = 5; o.add(s);
    }
    // What is held in the arms, drawn small against the chest. When sitting or lying, the pack stands alongside.
    this.props = props; this.held = new THREE.Group(); this.held.position.set(0, 0.2, 0.3); this.held.scale.setScalar(0.72); this.torso.add(this.held); this.heldAs = '';
    this.beside = null; this.packAs = '';
    this.pose = {};
    this.phase = 0;
    scene.add(this.group);
  }

  update(g, y, dt) {
    const p = g.p, a = g.current, work = a && a.phase === 'work' && a.time > 0, off = g.body.off;
    this.phase += dt * (g.moving ? 2.1 + g.moving * 2.55 : 1);
    this.coat.color.setRGB(...LAYERS[off.jacket ? (off.sweater ? 'shirt' : 'sweater') : 'jacket']);
    const s = Math.sin(this.phase), c = Math.cos(this.phase), t = this.phase;
    // Joint angles for this moment. Positive swings the limb forward.
    let q = { y: 0, lean: 0.03, roll: 0, twist: 0, head: 0, aL: 0.08, aR: 0.08, eL: 0.16, eR: 0.16, lL: 0, lR: 0, kL: 0.02, kR: 0.02, sL: 0.1, sR: -0.1, lie: 0 };
    const what = g.lying ? 'lie' : g.sitting ? 'sit' : g.moving ? 'walk' : work ? a.pose || 'stand' : 'stand';
    if (what === 'walk') {
      const run = Math.min(1, Math.max(0, (g.moving - 1.2) / 2.6)), k = 0.48 + run * 0.4;
      q = { ...q, lean: 0.08 + run * 0.2, twist: s * 0.09, y: Math.abs(c) * 0.035 - 0.03 - run * 0.02, lL: s * k, lR: -s * k, kL: Math.max(0, c) * (0.75 + run * 0.7) + 0.06, kR: Math.max(0, -c) * (0.75 + run * 0.7) + 0.06, aL: -s * k * 0.85, aR: s * k * 0.85, eL: 0.35 + run * 0.9, eR: 0.35 + run * 0.9 };
    } else if (what === 'chop') {
      const u = (t * 0.62) % 1, up = u < 0.62 ? u / 0.62 : 1 - Math.pow((u - 0.62) / 0.13, 2), h = Math.max(0, Math.min(1, up)), w = h * h * (3 - 2 * h);
      q = { ...q, lean: 0.5 - w * 0.46, twist: -0.35 + w * 0.35, y: -0.06, lL: 0.28, lR: -0.22, kL: 0.24, kR: 0.18, aL: 0.75 + w * 1.75, aR: 0.75 + w * 1.75, eL: 0.25 + w * 0.7, eR: 0.25 + w * 0.7, sL: -0.28, sR: 0.28, head: -0.2 };
      this.strike = u > 0.72 && this.lastU <= 0.72; this.lastU = u;
    } else if (what === 'saw') {
      const u = Math.sin(t * 5);
      q = { ...q, lean: 0.62, y: -0.22, lL: 0.75, lR: -0.15, kL: 0.95, kR: 0.6, aL: 0.95, aR: 0.75 + u * 0.35, eL: 0.3, eR: 0.85 - u * 0.5, head: -0.25 };
    } else if (what === 'kneel') {
      const u = Math.sin(t * 3.4), v = Math.cos(t * 2.7);
      q = { ...q, lean: 0.62 + u * 0.04, y: -0.5, lL: 1.45, lR: 0.12, kL: 1.65, kR: 1.75, aL: 1.0 + u * 0.22, aR: 1.0 - u * 0.24, eL: 0.35 + v * 0.18, eR: 0.35 - v * 0.18, head: 0.1 };
    } else if (what === 'reach') {
      const u = Math.sin(t * 2.6);
      q = { ...q, lean: -0.02, aL: 2.0 + u * 0.25, aR: 2.2 - u * 0.3, eL: 0.5 + u * 0.2, eR: 0.45 - u * 0.2, head: -0.25, lL: 0.12, lR: -0.1 };
    } else if (what === 'look') q = { ...q, twist: Math.sin(t * 1.1) * 0.35, head: -0.1, aR: 1.9, eR: 1.9, sR: 0.2 };
    else if (what === 'sit') q = { ...q, y: -0.72, lean: 0.22 + Math.sin(t * 0.9) * 0.012, lL: 1.35, lR: 1.25, kL: 1.5, kR: 1.35, aL: 0.85, aR: 0.8, eL: 0.75, eR: 0.8, sL: -0.1, sR: 0.1, head: 0.12 };
    else if (what === 'lie') q = { ...q, lie: 1, y: -0.8, lL: 0.7, lR: 0.5, kL: 1.0, kR: 0.85, aL: 0.9, aR: 0.7, eL: 1.3, eR: 1.4, lean: 0.25 };
    else { const br = Math.sin(t * 1.5) * 0.015; q.lean += br; if (g.body.shiver > 40) q.twist = Math.sin(t * 38) * 0.025, q.aL = 0.7, q.aR = 0.7, q.eL = 1.7, q.eR = 1.7, q.sL = -0.35, q.sR = 0.35; }

    if ((what === 'walk' || what === 'stand') && g.pack.some(s => s.in === 'arms')) Object.assign(q, { aL: 0.55, aR: 0.55, eL: 1.15, eR: 1.15, sL: -0.18, sR: 0.18 });

    // Under a low roof, bend enough that the head stays below it.
    if (!g.lying && !g.sitting && what !== 'kneel') {
      const k = Math.min(1.15, Math.max(0, (2 - (g.env.roof ? g.env.roof.head : 9)) / 0.85));
      q.lean += 0.74 * k; q.head -= 0.4 * k; q.y -= 0.1 * k; q.lL += 0.62 * k; q.lR += 0.5 * k; q.kL += 1.15 * k; q.kR += 1.05 * k;
    }

    const k = Math.min(1, dt * (what === 'chop' || what === 'walk' ? 18 : 9)), P = this.pose;
    for (const n in q) P[n] = P[n] === undefined ? q[n] : ease(P[n], q[n], k);
    this.group.position.set(p.x, y - (g._cover && g._cover.bank < -0.2 ? 0.12 : 0), p.z);
    this.group.rotation.y = p.dir;
    this.body.rotation.x = -P.lie * 1.5; this.body.rotation.z = 0; this.body.position.set(0, P.lie * 0.2 + P.y * (1 - P.lie), P.lie * 0.75);
    this.torso.rotation.set(P.lean, P.twist, 0); this.head.rotation.x = P.head;
    this.armL[0].rotation.set(-P.aL, 0, P.sL); this.armR[0].rotation.set(-P.aR, 0, P.sR);
    this.armL[1].rotation.x = -P.eL; this.armR[1].rotation.x = -P.eR;
    this.legL[0].rotation.x = -P.lL; this.legR[0].rotation.x = -P.lR; this.legL[1].rotation.x = P.kL; this.legR[1].rotation.x = P.kR;
    this.axe.visible = what === 'chop' && g.has('axe');
    const worn = !g.bag, rest = g.lying || g.sitting;
    this.pack.visible = worn && !rest;
    this.carry(g, worn, rest, what);
  }

  carry(g, worn, rest, what) {
    // Only a real bedroll or blanket on the straps shows on the pack.
    const roll = worn && g.pack.find(s => s.in === 'straps' && ROLLS[s.id]);
    if (this.roll) { this.roll.visible = !!roll; if (roll) this.roll.material.color.setRGB(...ROLLS[roll.id]); }
    if (this.hangs) this.hangs.visible = g.pack.some(s => s.id === 'pot');
    const arms = g.pack.filter(s => s.in === 'arms'), busy = rest || !['walk', 'stand'].includes(what), as = busy ? '' : arms.map(s => s.id + s.n).sort().join();
    if (as !== this.heldAs) {
      this.heldAs = as; this.held.clear();
      if (as) {
        const by = {}; for (const s of arms) by[s.id] = (by[s.id] || 0) + s.n;
        const most = { boughs: 2, debris: 2, round: 2, split: 6, pole: 2, sticks: 2, twigs: 2, stone: 3 };
        this.held.add(this.props.build({ type: 'pile', id: 't1', items: Object.keys(by).map(id => ({ id, n: Math.min(by[id], most[id] || 1) })) }));
      }
    }
    const pk = worn && rest ? 'pack' + (roll ? roll.id : '') : '';
    if (pk !== this.packAs) {
      this.packAs = pk; if (this.beside) this.group.remove(this.beside);
      this.beside = pk ? this.props.build({ type: 'pack', id: 't1', items: g.pack.filter(s => s.in === 'straps') }) : null;
      if (this.beside) { this.beside.position.set(-0.85, 0, 0.1); this.group.add(this.beside); }
    }
  }
}
