// The waterfall where the river comes out of the mountains: a sheet of white water laid down the rocks, and the spray that hangs at its foot.
import * as THREE from 'three';
import { shared } from './models.js';
import { rng, smooth } from './rng.js';

const REACH = 95;          // metres from him at which it is worth drawing

export class Falls {
  constructor(world, scene, noise, ice) {
    this.at = world.places && world.places.falls(); if (!this.at) return;
    this.world = world; this.scene = scene; this.noise = noise; this.ice = ice;
  }
  // Built the first time he comes near.
  build() {
    const { x: X, z: Z } = this.at, w = this.world, rows = 74, cols = 6, pos = [], uv = [], fall = [], idx = [], top = 21, foot = -2.6;
    const mid = s => X + Math.sin(s * 0.42) * 0.9 * smooth(2, 9, s) + Math.sin(s * 0.17 + 1) * 2.2 * smooth(4, 16, s), wide = s => s > 2 ? 1.15 + 0.25 * Math.sin(s * 0.9) : 1.35 + 0.5 * smooth(2, -2.4, s);
    let run = 0, last = null;
    for (let j = 0; j <= rows; j++) {
      const s = top + (foot - top) * j / rows, cx = mid(s), z = Z - s, y0 = Math.max(0.02, w.height(cx, z)), drop = smooth(0.6, 3, (w.height(cx, z - 0.5) - w.height(cx, z + 0.5)));
      if (last !== null) run += Math.hypot((top - foot) / rows, y0 - last); last = y0;
      for (let i = 0; i <= cols; i++) { const u = i / cols * 2 - 1, x = cx + u * wide(s), h = s < 0.4 ? 0.05 : Math.max(0.02, w.height(x, z)); pos.push(x, Math.max(h, y0 - 0.3) + 0.10 + 0.22 * drop + 0.12 * (1 - u * u), z + 0.35 * drop); uv.push(u, run); fall.push(drop); }
    }
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const a = j * (cols + 1) + i, b = a + 1, c = a + cols + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aFall', new THREE.Float32BufferAttribute(fall, 1)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.MeshStandardMaterial({ roughness: 0.5, transparent: true, depthWrite: false, side: THREE.DoubleSide }), long = run;
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { uTime: shared.uTime, uNoise: { value: this.noise }, uIce: this.ice });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aFall; varying float vFall; varying vec2 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFall = aFall; vAt = uv;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uTime, uIce; uniform sampler2D uNoise; varying float vFall; varying vec2 vAt;')
        .replace('#include <map_fragment>', `
          float still = smoothstep(0.05, 0.30, uIce), t = uTime * mix(1.0, 0.0, step(0.5, still)), bend = texture2D(uNoise, vec2(vAt.x * 0.10, vAt.y * 0.05 - t * 0.10)).r - 0.5;
          // Long threads of water that part and join, quicker where it drops.
          float a = texture2D(uNoise, vec2(vAt.x * 0.33 + bend * 0.12, vAt.y * 0.045 - t * 0.42)).g, b = texture2D(uNoise, vec2(vAt.x * 0.80 + 0.3 + bend * 0.2, vAt.y * 0.10 - t * 0.66)).b, white = mix(smoothstep(0.50, 0.66, a * 0.55 + b * 0.45), smoothstep(0.36, 0.58, a * 0.5 + b * 0.5), vFall);
          vec3 c = mix(vec3(0.045, 0.105, 0.115), vec3(0.66, 0.73, 0.74), white); c = mix(c, mix(vec3(0.26, 0.40, 0.46), vec3(0.56, 0.66, 0.70), white), still);
          float edge = 1.0 - smoothstep(0.55, 0.98, abs(vAt.x) + (b - 0.5) * 0.55), ends = smoothstep(0.0, 3.0, vAt.y) * smoothstep(0.0, 1.8, ${long.toFixed(2)} - vAt.y);
          diffuseColor.rgb = c; diffuseColor.a = edge * ends * mix(0.78, 0.96, max(white, still));`);
    };
    const sheet = new THREE.Mesh(g, m); sheet.receiveShadow = true; sheet.renderOrder = 3;
    // Spray: soft puffs that swell and drift off the foot of it.
    const n = 46, r = rng(77), p = new Float32Array(n * 3), k = new Float32Array(n * 2); for (let i = 0; i < n; i++) { p.set([(r() - 0.5) * 4.6, 0.1 + r() * 0.5, 0.4 + r() * 2.2], i * 3); k.set([r(), r()], i * 2); }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(p, 3)); q.setAttribute('aK', new THREE.BufferAttribute(k, 2));
    this.u = { uT: shared.uTime, uL: { value: new THREE.Color() }, uPx: { value: 20 }, uA: { value: 1 } };
    const spray = new THREE.Points(q, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false,
      vertexShader: 'attribute vec2 aK; uniform float uT, uPx; varying float vA; void main(){ float t = fract(uT * (0.10 + 0.08 * aK.y) + aK.x); vec3 q = position + vec3((aK.y - 0.5) * 2.4 * t, 2.6 * t * (0.5 + aK.x), 1.8 * t); vA = smoothstep(0.0, 0.2, t) * (1.0 - t); gl_Position = projectionMatrix * modelViewMatrix * vec4(q, 1.0); gl_PointSize = uPx * (0.9 + 2.0 * t); }',
      fragmentShader: 'uniform vec3 uL; uniform float uA; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(uL, uA * 0.17 * vA * (1.0 - smoothstep(0.0, 1.0, d))); }' }));
    spray.position.set(X, 0, Z); spray.renderOrder = 4; spray.frustumCulled = false; this.sheet = sheet; this.spray = spray; this.scene.add(sheet, spray);
  }
  /** px: how many dots on the screen to a metre. light: the colour of the air. */
  update(p, px, light) {
    if (!this.at) return; const near = Math.hypot(p.x - this.at.x, p.z - this.at.z) < REACH; if (!near && !this.sheet) return; if (!this.sheet) this.build();
    this.sheet.visible = near; this.spray.visible = near && this.ice.value < 0.15; this.u.uPx.value = px; this.u.uL.value.copy(light);
  }
  dispose() { if (this.sheet) for (const o of [this.sheet, this.spray]) { this.scene.remove(o); o.geometry.dispose(); o.material.dispose(); } this.sheet = null; }
}
