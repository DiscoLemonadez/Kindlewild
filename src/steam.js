// Mist off the water at dawn, and the ice going out in spring. Both follow from the weather and the land, so they come when they would.
// Mist: a still, clear night cools the air far below the water, and the water smokes until the sun has warmed the air again.
// Ice: it rots in place first. Then the river lets go within a day or two and carries it off in floes, and the lake follows a little later.
import * as THREE from 'three';
import { smooth } from './rng.js';

const LAYERS = 10;
/** How thickly the water smokes, 0 to 1. The gap between water and air has to be a wide one, and any wind tears it away. */
export function steamAt(g) {
  const w = g.env.weather, s = g.season, gap = (s.water || 0) - (w.temp - 32) / 1.8;
  return smooth(4.5, 11, gap) * (1 - smooth(3, 7, w.wind)) * (1 - smooth(0.05, 0.5, w.rain + (w.snow || 0))) * (1 - smooth(0.004, 0.03, s.ice || 0));
}
export class Steam {
  constructor(scene, noise) {
    this.scene = scene; this.u = { uNoise: { value: noise }, uAt: { value: new THREE.Vector2() }, uHow: { value: new THREE.Vector4() }, uC: { value: new THREE.Color() }, uLit: { value: new THREE.Color() } }; this.shown = 0; this.lift = 0; this.list = new Set();
    // Thin sheets one above the other, each with more holes than the one below, so the mist has depth and lies round whatever stands in it.
    this.mat = new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false,
      vertexShader: `attribute float aDepth, aCalm, aLay; uniform vec4 uHow; varying vec3 vAt; varying float vIn;
        void main(){ vec3 q = position; float k = aLay; q.y = 0.06 + pow(k, 1.25) * uHow.y + uHow.z * k; vAt = vec3(q.x, k, q.z); vIn = smoothstep(-0.02, 0.35 + 0.5 * k, aDepth) * mix(0.55, 1.0, smoothstep(0.0, 0.9, abs(aCalm))); gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.0); }`,
      fragmentShader: `uniform sampler2D uNoise; uniform vec2 uAt; uniform vec4 uHow; uniform vec3 uC, uLit; varying vec3 vAt; varying float vIn;
        void main(){ float k = vAt.y; vec2 p = vAt.xz - uAt * (0.9 + 0.12 * k) - vec2(1.5, 0.9) * k; vec2 warp = (texture2D(uNoise, p * 0.050 + k * 0.012).rg - 0.5) * 3.0;
          float big = texture2D(uNoise, (p + warp) * vec2(0.026, 0.044)).b, mid = texture2D(uNoise, (p + warp * 1.3) * vec2(0.085, 0.140) + k * 0.03).a, fine = texture2D(uNoise, (p + warp) * 0.33 + vec2(k * 0.07, -uHow.w * 0.012)).r, n = big * 0.52 + mid * 0.41 + fine * 0.07;
          float from = mix(0.38, 0.52, k) - 0.05 * uHow.x, a = smoothstep(from, from + 0.27, n) * mix(1.0, 0.45, k) + (1.0 - k) * 0.07;
          gl_FragColor = vec4(mix(uC, uLit, smoothstep(0.35, 1.0, k) * 0.75 + 0.25 * smoothstep(0.45, 0.7, n)), clamp(a * vIn * uHow.x * 0.072, 0.0, 1.0)); }` });
    this.lay = new THREE.InstancedBufferAttribute(new Float32Array(LAYERS).map((_, i) => i / (LAYERS - 1)), 1);
  }
  /** The mist over one piece of water. It shares the water's own shape. */
  over(geo) {
    const g = new THREE.InstancedBufferGeometry(); for (const n of ['position', 'aDepth', 'aCalm']) g.setAttribute(n, geo.attributes[n]); g.setIndex(geo.index); g.setAttribute('aLay', this.lay); g.instanceCount = LAYERS;
    const m = new THREE.Mesh(g, this.mat); m.renderOrder = 6; m.frustumCulled = false; m.visible = false; this.scene.add(m); this.list.add(m); return m;
  }
  drop(m) { this.scene.remove(m); this.list.delete(m); }
  /** air: the colour the mist has now. sun: the low light that catches its top. */
  step(dt, want, wind, day, air, sun, low, jump) {
    const k = jump ? 1 : 1 - Math.exp(-dt * 0.5); this.shown += (want - this.shown) * k; this.lift += (day - this.lift) * k;
    const u = this.u, on = this.shown > 0.01; for (const m of this.list) m.visible = on; if (!on) return;
    u.uAt.value.x += wind.x * dt * 0.22; u.uAt.value.y += wind.y * dt * 0.22 + dt * 0.03;
    // As the sun climbs the whole bank of it rises, comes apart and is gone.
    u.uHow.value.set(this.shown, 0.6 + 0.5 * this.shown, 1.7 * this.lift, u.uHow.value.w + dt); u.uC.value.copy(air); u.uLit.value.copy(air).lerp(sun, 0.62 * low);
  }
}

// Water shader: the breaking ice. uBreak: how far gone on running water, on still water, how far it has drifted, and how rotten what still lies is.
export const spring = { uBreak: { value: new THREE.Vector4() }, uPans: { value: 0 } };
export const FLOES = `
  vec2 fHash(vec2 p){ return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
  // The floe a point is on: how far in from its edge, its own number, and which way its middle lies.
  vec4 floe(vec2 p){ vec2 n = floor(p), f = fract(p), mg = vec2(0.0), mr = vec2(0.0); float best = 9.0;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(float(i), float(j)), r = g + fHash(n + g) * 0.86 - f; float d = dot(r, r); if (d < best) { best = d; mr = r; mg = g; } }
    float e = 9.0; for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) { vec2 g = mg + vec2(float(i), float(j)), r = g + fHash(n + g) * 0.86 - f; if (dot(mr - r, mr - r) > 0.0001) e = min(e, dot(0.5 * (mr + r), normalize(r - mr))); }
    return vec4(e, fHash(n + mg + 17.0).x, mr); }`;
// Pans of new ice adrift in autumn: round, grey, with a pale rim where they grind on each other.
export const PANS = `
  { vec2 at = vec2(vRun.x, vW.z - uBreak.z), wob = (texture2D(uNoise, at * 0.31).rg - 0.5) * 0.5; float size = mix(0.45, 1.15, smoothstep(1.2, 2.8, vRun.y)); vec4 one = floe(at / size + wob); float r = length(one.zw), wide = 0.26 + 0.20 * fract(one.y * 9.1);
    float pan = smoothstep(wide, wide - 0.05, r) * smoothstep(0.02, 0.06, one.x) * step(one.y, uPans * 0.95) * smoothstep(0.05, 0.16, vD) * (1.0 - gIce), rim = smoothstep(wide - 0.13, wide - 0.05, r);
    float mush = smoothstep(0.60 - 0.12 * uPans, 0.72, texture2D(uNoise, at * vec2(0.55, 0.20)).g) * uPans * 0.5 * (1.0 - gIce) * smoothstep(0.1, 0.3, vD);
    c = mix(c, vec3(0.16, 0.20, 0.215), mush); c = mix(c, mix(vec3(0.20, 0.25, 0.27), vec3(0.42, 0.47, 0.49), rim * 0.8), pan); rip *= 1.0 - max(pan, mush); clearness = mix(clearness, 0.97, pan); }`;
export const ICE_OUT = `
  { float gone = mix(uBreak.x, uBreak.y, step(0.5, calm)), rot = uBreak.w;
    vec4 slow = texture2D(uNoise, vW.xz * 0.09), quick = texture2D(uNoise, vW.xz * 0.41);
    if (rot > 0.001 && gone < 0.001) { // Rotten: grey, soaked and dark in patches, with meltwater standing along the banks.
      c = mix(c, mix(vec3(0.035, 0.055, 0.062), vec3(0.135, 0.160, 0.165), smoothstep(0.38, 0.62, slow.g * 0.55 + quick.r * 0.45)), gIce * rot * 0.8); float moat = smoothstep(0.30, 0.10, vD + (quick.g - 0.5) * 0.16) * rot; gIce *= 1.0 - moat; clearness = mix(clearness, 0.8, moat); }
    if (gone > 0.001) {
      float size = mix(vRun.y, 5.2, step(0.5, calm)), drift = mix(uBreak.z, uBreak.z * 0.045, step(0.5, calm)); vec2 at = vec2(mix(vRun.x, vW.x, step(0.5, calm)), vW.z - drift);
      vec2 torn = (texture2D(uNoise, at * 0.23 / size + 0.3).rg - 0.5) * 0.42 + (texture2D(uNoise, at * 0.95 / size).ba - 0.5) * 0.12; vec4 one = floe(at / size + torn), two = floe(at / size * 2.7 + torn * 2.0 + 40.0);
      float left = 1.06 - 1.0 * pow(gone, 0.75), gap = 0.014 + 0.13 * gone + 0.05 * fract(one.y * 7.3), big = smoothstep(gap, gap + 0.022, one.x) * step(one.y, left), bits = smoothstep(0.07, 0.11, two.x) * step(two.y, left * 0.42) * (1.0 - big) * step(0.04, gone);
      float lie = max(big, bits), rim = big * (1.0 - smoothstep(gap + 0.02, gap + 0.075, one.x)), near = dot(normalize(one.zw), normalize(uFrom.xy));
      // Ice still fast to the bank, until late.
      float shelf = smoothstep(0.16, 0.12, vD + (quick.r - 0.5) * 0.22) * (1.0 - smoothstep(0.45, 0.85, gone)); lie = max(lie * smoothstep(0.03, 0.10, vD), shelf);
      vec3 top = mix(vec3(0.21, 0.255, 0.27), vec3(0.42, 0.465, 0.475), smoothstep(0.36, 0.62, texture2D(uNoise, at * 0.33).g * 0.6 + texture2D(uNoise, at * 0.9).r * 0.4)) * (0.80 + 0.32 * fract(one.y * 13.7)); top = mix(top, vec3(0.13, 0.19, 0.20), 0.45 * smoothstep(0.52, 0.66, texture2D(uNoise, at * 0.17 + 0.4).b));
      top = mix(top, near < -0.15 ? vec3(0.085, 0.165, 0.185) : vec3(0.66, 0.70, 0.71), rim * 0.85);          // the thick side of a floe shows towards us, dark and green. Its far edge catches the light
      c = mix(wet * (1.0 - 0.35 * smoothstep(0.0, gap, one.x) * step(one.y, left)), top, lie); gIce = lie; clearness = mix(mix(0.58, 0.95, deep), 0.98, lie) * smoothstep(0.0, 0.05, vD); rip *= 1.0 - lie; } }`;
