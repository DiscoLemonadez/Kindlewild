// The one thing the pointer is on gets a thin, soft line around the part of it that can be seen. Nothing else on the screen changes.
import * as THREE from 'three';
import { bend, LEAVES, shared, strippedGeo } from './models.js';

export class Select {
  constructor() {
    this.scene = new THREE.Scene(); this.scene.matrixWorldAutoUpdate = false; this.target = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false, samples: 4 });
    this.on = null; this.next = null; this.seen = 0; this.strength = 1; this.mats = new Map(); this.cut = null; this.depth = { value: null }; this.px = { value: new THREE.Vector2() }; this.slack = { value: 0 }; this.gone = { value: 0 };
  }
  // Flat white, but only where this thing is not hidden behind something else or under the ground. Plants sway, lose leaves, sink in snow and fade here as they do in the picture.
  paint(mat) {
    const map = mat.alphaTest || mat.transparent ? mat.map : null, plant = mat.userData.plant, key = (map ? map.uuid : '') + JSON.stringify(plant || 0);
    if (!this.mats.has(key)) { const { sway = 0, leaf = false, sink = 0, fall = 1 } = plant || {}; this.mats.set(key, new THREE.ShaderMaterial({
      uniforms: { ...shared, tMap: { value: map }, tDepth: this.depth, uPx: this.px, uSlack: this.slack, uGone: this.gone, uMore: { value: mat.alphaTest ? 3 : 1 }, uSway: { value: sway }, uSink: { value: sink }, uFall: { value: fall }, uStub: { value: leaf ? 0.8 : 0.42 } },
      side: THREE.DoubleSide, depthTest: false, depthWrite: false,
      vertexShader: `varying vec2 vMapUv; varying float vCard, vTall; uniform float uTime, uWind, uSnow, uSway, uSink; uniform vec4 uGust; ${plant ? 'attribute float aCard;' : ''}
        #include <skinning_pars_vertex>
        void main(){ vMapUv = uv; vCard = 0.0; vTall = 0.0;
        #include <skinbase_vertex>
        #include <begin_vertex>
        #include <skinning_vertex>
        ${plant ? `vCard = aCard; float tallness = length(modelMatrix[1].xyz); vTall = position.y * tallness;
        ${bend('uSway', '(uSink > 0.0 ? min(uSnow * 1.7, 0.5) * uSink : min(uSnow, -uSink))', 'modelMatrix')}` : ''}
        gl_Position = projectionMatrix * modelViewMatrix * vec4(transformed, 1.0); }`,
      fragmentShader: `varying vec2 vMapUv; varying float vCard, vTall; uniform sampler2D tMap, tDepth; uniform vec2 uPx; uniform float uSlack, uMore, uGone, uStub, uFall, uLeaves;
        void main(){ ${map ? 'if (texture2D(tMap, vMapUv).a < 0.4) discard;' : ''} ${plant && map ? LEAVES('uFall') : ''}
          if (uGone * smoothstep(0.02, uStub, vTall) > 0.5) discard;
          if (gl_FragCoord.z > texture2D(tDepth, gl_FragCoord.xy * uPx).r + uSlack * uMore) discard; gl_FragColor = vec4(1.0); }`,
    })); }
    return this.mats.get(key);
  }
  // what: { id, of, parts: [{ geo, mat }], matrix } for a plant or a stone, or { id, group } for something built or an animal.
  set(what) { this.next = what; }
  build(what) {
    this.scene.clear(); this.on = what; if (this.cut) this.cut.forEach(g => g.dispose()); this.cut = []; if (!what) return;
    const add = (geo, mat, matrix, body) => {
      const paint = this.paint(mat), m = body ? new THREE.SkinnedMesh(geo, paint) : new THREE.Mesh(geo, paint);
      if (body) { m.skeleton = body.skeleton; m.bindMatrix = body.bindMatrix; m.bindMatrixInverse = body.bindMatrixInverse; }
      m.matrixWorld = matrix; m.frustumCulled = false; this.scene.add(m);                                         // the thing's own matrix, so the line moves with it
    };
    const lines = new Set(what.group && what.group.userData.lines);                                                    // its dark drawn edge is not part of its shape
    if (what.group) what.group.traverseVisible(o => { if (o.isMesh && o.castShadow && !lines.has(o)) add(o.geometry, o.material, o.matrixWorld, o.isSkinnedMesh ? o : null); });
    else for (const p of what.parts) { const geo = what.gone ? strippedGeo(p.geo, what.gone) : p.geo; if (geo !== p.geo) this.cut.push(geo); add(geo, p.mat, what.matrix); }
  }
  // Fades out on the old thing and in on the new one.
  step(dt) {
    const id = this.next ? this.next.id : null, was = this.on ? this.on.id : null;
    if (this.on && this.next && id === was && this.on.group !== this.next.group) this.build(this.next);              // built further while he looks at it
    if (id !== was) { this.seen -= dt / 0.09; if (this.seen <= 0 || !this.on) { this.seen = 0; this.build(this.next); } }
    else if (this.on) this.seen = Math.min(1, this.seen + dt / 0.16);
    return this.seen;
  }
  render(r, cam, full, u) {
    u.uPick.value = this.on ? this.seen * this.seen * (3 - 2 * this.seen) * this.strength : 0; if (!u.uPick.value) return;
    if (this.target.width !== full.width || this.target.height !== full.height) this.target.setSize(full.width, full.height);
    this.depth.value = full.depthTexture; this.px.value.set(1 / full.width, 1 / full.height); this.gone.value = this.on.of && this.on.of.fade || 0; this.slack.value = 0.12 / (cam.far - cam.near);
    r.setRenderTarget(this.target); const old = r.getClearAlpha(); r.setClearAlpha(0); r.clear(); r.render(this.scene, cam); r.setClearAlpha(old);
    u.tPick.value = this.target.texture;
  }
}
