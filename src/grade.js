// The last step of every picture. The forest is drawn into a buffer first, then the air and the mood are laid over it:
// cloud shadows drifting across the land, mist lying in the low ground, slanting light, the glow of a fire, and the colour of the hour.
import * as THREE from 'three';
import { STYLE } from './style.js';

const quad = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const pass = (uniforms, fragmentShader) => new THREE.ShaderMaterial({ uniforms, vertexShader: quad, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false });
const V3 = () => ({ value: new THREE.Vector3() }), C = () => ({ value: new THREE.Color() }), N = (v = 0) => ({ value: v });

export class Grade {
  constructor(renderer, noise) {
    this.r = renderer;
    const depth = new THREE.DepthTexture(4, 4, THREE.UnsignedInt248Type); depth.format = THREE.DepthStencilFormat;
    this.full = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, stencilBuffer: true, depthTexture: depth });
    const small = () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
    this.near = [small(), small()]; this.soft = [small(), small()]; this.wide = [small(), small()];
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.mesh.frustumCulled = false;
    this.scene = new THREE.Scene(); this.scene.add(this.mesh);
    // What is brighter than paper glows. At night that is only the fire, the lamp and the sparks.
    this.bright = pass({ tIn: N(null), uFrom: N(1) }, 'varying vec2 vUv; uniform sampler2D tIn; uniform float uFrom; void main(){ vec3 c = min(texture2D(tIn, vUv).rgb, vec3(12.0)); float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(uFrom, uFrom * 2.2, l), 1.0); }');
    this.blur = pass({ tIn: N(null), uStep: { value: new THREE.Vector2() } }, `varying vec2 vUv; uniform sampler2D tIn; uniform vec2 uStep;
      void main(){ vec3 c = texture2D(tIn, vUv).rgb * 0.227; c += (texture2D(tIn, vUv + uStep * 1.385).rgb + texture2D(tIn, vUv - uStep * 1.385).rgb) * 0.316; c += (texture2D(tIn, vUv + uStep * 3.231).rgb + texture2D(tIn, vUv - uStep * 3.231).rgb) * 0.0703; gl_FragColor = vec4(c, 1.0); }`);
    const u = this.u = {
      tIn: N(null), tDepth: N(null), tNear: N(null), tWide: N(null), tNoise: { value: noise }, uTime: N(), uPx: { value: new THREE.Vector2() },
      uAt: V3(), uBack: V3(), uRight: V3(), uUp: V3(), uHalf: { value: new THREE.Vector2() }, uRange: { value: new THREE.Vector2() }, uSun: V3(),
      uClouds: N(), uDrift: { value: new THREE.Vector2() }, uMist: N(), uFog: N(0), uMan: V3(), uMistC: C(), uLow: N(), uShaft: N(), uShaftC: C(), uGlow: N(1),
      uExposure: N(1), uSat: N(1), uEmber: N(0), uCool: C(), uWarm: C(), uContrast: N(1), uEdge: N(0.3), uAO: N(0.5),
      tPick: N(null), uPick: N(0), uLine: N(1.6), uFirm: N(0.5), tSoft: N(null), tSee: N(null), uSee: { value: new THREE.Vector3() }, uVeilC: C(), uDim: { value: new THREE.Vector2(0.4, 0.6) },        // what he sees: 1 / size of the map, half a cell, and how strongly it shows
    };
    this.last = pass(u, `
      varying vec2 vUv; uniform sampler2D tIn, tDepth, tNear, tWide, tNoise, tSoft, tSee, tPick; uniform float uPick, uLine, uFirm; uniform vec3 uSee, uVeilC; uniform vec2 uDim; uniform vec2 uPx, uHalf, uRange, uDrift; uniform vec3 uMan, uAt, uBack, uRight, uUp, uSun, uMistC, uShaftC, uCool, uWarm;
      uniform float uTime, uClouds, uMist, uFog, uLow, uShaft, uGlow, uExposure, uSat, uEmber, uContrast, uEdge, uAO;
      float far(vec2 p){ return mix(uRange.x, uRange.y, texture2D(tDepth, p).r); }
      vec2 sight(vec2 p){ vec2 q = p * uSee.x; float e = uSee.y;
        return texture2D(tSee, q).rg * 0.28 + (texture2D(tSee, q + vec2(e, e * 0.4)).rg + texture2D(tSee, q + vec2(-e * 0.4, e)).rg + texture2D(tSee, q - vec2(e, e * 0.4)).rg + texture2D(tSee, q - vec2(-e * 0.4, e)).rg) * 0.18; }
      vec3 fit(vec3 v){ return (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.4329510) + 0.238081); }
      vec3 film(vec3 c){ c *= uExposure / 0.6;
        c = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777) * c; c = fit(c);
        return clamp(mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602) * c, 0.0, 1.0); }
      void main(){
        vec3 c = texture2D(tIn, vUv).rgb; float z = far(vUv);
        vec2 s = (vUv * 2.0 - 1.0) * uHalf; vec3 w = uAt + uRight * s.x + uUp * s.y - uBack * z;
        // Things sit in the land: a soft dark where they meet it.
        float dark = 0.0;
        for (int i = 0; i < 12; i++) { float a = float(i) * 2.399963, r = (0.10 + 0.62 * sqrt((float(i) + 0.5) / 12.0)); vec2 o = vec2(cos(a), sin(a)) * r / (uHalf * 2.0); float d = z - far(vUv + o); dark += smoothstep(0.10, 0.45, d) * (1.0 - smoothstep(0.9, 2.2, d)); }
        c *= 1.0 - uAO * dark / 12.0;
        // Clouds pass over, and their shadows cross the land.
        vec2 q = w.xz * 0.0085 + uDrift; float n = texture2D(tNoise, q).r * 0.7 + texture2D(tNoise, q * 2.3 + 0.37).g * 0.3;
        c *= mix(vec3(1.0), vec3(0.60, 0.65, 0.74), uClouds * smoothstep(0.50, 0.64, n));
        // Mist fills the low ground and leaves the tops of the trees clear.
        float drift = texture2D(tNoise, w.xz * 0.016 + uDrift * 1.7 + vec2(uTime * 0.0016, 0.0)).b * 0.6 + texture2D(tNoise, w.xz * 0.043 - uDrift + vec2(0.0, uTime * 0.0021)).a * 0.4;
        float mist = uMist * exp(-max(0.0, w.y - uLow) * 0.42) * (0.30 + 1.25 * smoothstep(0.36, 0.66, drift));
        float away = distance(w.xz, uMan.xz); mist *= 1.0 - uFog * mix(0.78, 0.30, smoothstep(4.0, 20.0, away));          // in fog he always sees his own few steps
        c = mix(c, uMistC, clamp(mist, 0.0, 0.85));
        // Fog closes in with distance from him. It thins toward the treetops and never hides the land.
        if (uFog > 0.003) { float veil = smoothstep(6.0, 30.0, away + (drift - 0.5) * 16.0) * (0.24 + 0.20 * smoothstep(0.36, 0.66, drift)) + 0.07; veil *= mix(1.0, 0.72, smoothstep(2.0, 9.0, w.y - uLow)); c = mix(c, mix(uMistC, vec3(dot(uMistC, vec3(0.333))), 0.35), clamp(veil * uFog, 0.0, 0.54)); }
        // Low sun comes in slanting bars between the trees.
        if (uShaft > 0.003) { vec2 d = normalize(vec2(dot(uSun, uRight), dot(uSun, uUp)) + 1e-4), g = vec2(dot(w, uRight), dot(w, uUp)); float p = g.x * d.y - g.y * d.x, along = dot(s / uHalf, d);
          float bars = smoothstep(0.50, 0.66, texture2D(tNoise, vec2(p * 0.030, uTime * 0.0009)).r * 0.65 + texture2D(tNoise, vec2(p * 0.075, 0.4 - uTime * 0.0013)).g * 0.35);
          c += uShaftC * uShaft * bars * smoothstep(-1.1, 1.1, along); }
        // What he cannot see only loses a little light, colour and sharpness, like the edge of the eye. The land always stays readable. Land he saw a while ago stays a little clearer than land he never saw.
        if (uSee.z > 0.0) { vec2 v = sight(w.xz + (texture2D(tNoise, w.xz * 0.05).rg - 0.5) * 2.2); float now = smoothstep(0.04, 0.72, v.r), kept = smoothstep(0.05, 0.6, v.g);
          vec3 veiled = mix(texture2D(tSoft, vUv).rgb, c, 0.72 + 0.28 * now); veiled = mix(vec3(dot(veiled, vec3(0.2126, 0.7152, 0.0722))) * uVeilC, veiled, mix(0.66, 1.0, now));
          veiled *= mix(mix(uDim.x, uDim.y, kept), 1.0, now); c = mix(c, veiled, uSee.z); }
        c += (texture2D(tNear, vUv).rgb * 0.45 + texture2D(tWide, vUv).rgb * 0.75) * uGlow;
        vec2 e = (vUv - 0.5) * vec2(1.0, 0.86); c *= 1.0 - uEdge * smoothstep(0.16, 0.62, length(e) * length(e) * 1.9);
        c = film(c);
        // Colour of the hour: one tint for the dark tones and one for the light ones.
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722)), hi = smoothstep(0.0, 0.62, l);
        // The night takes colour from the forest, never from the fire: what is lit warm keeps it, so the camp glows amber in the quiet.
        float warm = uEmber * smoothstep(0.16, 0.52, (c.r - c.b) / (c.r + 0.02)) * smoothstep(0.012, 0.10, c.r);
        ${STYLE.calm ? `float lit = smoothstep(0.40, 0.70, (c.r - c.b) / (c.r + 0.02)) * smoothstep(0.45, 0.80, c.r); c = mix(vec3(l), c, mix(mix(uSat, 1.0, lit), max(uSat, ${(0.78 + 0.2 * STYLE.sat).toFixed(2)}), warm)); c *= vec3(${STYLE.tint.map(x => x.toFixed(3)).join(', ')}); c = mix(c, c * vec3(1.07, 0.93, 0.80), warm); ${STYLE.flat ? 'c = mix(c, vec3(l) * vec3(1.07, 1.0, 0.86), 0.20 * (1.0 - warm) * (1.0 - lit));' : ''}` : 'c = mix(vec3(l), c, mix(uSat, max(uSat, 1.12), warm)); c = mix(c, c * vec3(1.06, 0.945, 0.85), warm);'} c.g = mix(c.g, min(c.g, c.r * 0.66 + 0.02), warm);          // straw and leaves by a fire go amber, not lemon
        c = max(c, 0.0) * mix(uCool, uWarm, hi);
        c = pow(max(c, 0.0), vec3(1.0 / 2.2)); c = mix(c, c * c * (3.0 - 2.0 * c), uContrast);
        // A thin, soft line around the one thing under the pointer.
        if (uPick > 0.0) { float self = texture2D(tPick, vUv).a, hard = 0.0, soft = 0.0;
          if (self < 1.0) { for (int i = 0; i < 12; i++) { float a = float(i) * 0.5236; vec2 o = vec2(cos(a), sin(a)) * uPx * uLine; hard += texture2D(tPick, vUv + o).a; soft += texture2D(tPick, vUv + o * 2.6).a; }
            hard *= 1.0 - smoothstep(6.5, 9.0, soft);                                                   // gaps inside it, as between sticks, stay as they are
            c = mix(c, vec3(0.0), (1.0 - self) * uPick * smoothstep(0.0, 6.0, soft) * 0.30 * uFirm); c = mix(c, vec3(0.99, 0.93, 0.78), (1.0 - self) * uPick * smoothstep(0.3, 5.5, hard) * 0.9 * uFirm); }
          c *= 1.0 + 0.07 * self * uPick * uFirm; }
        ${STYLE.grain ? `{ vec2 gp = floor(gl_FragCoord.xy); float gn = fract(sin(dot(gp, vec2(12.9898, 78.233))) * 43758.5) + fract(sin(dot(gp, vec2(39.346, 11.135))) * 24634.6) - 1.0; c += gn * ${STYLE.grain.toFixed(4)} * (1.0 - 0.6 * smoothstep(0.5, 1.0, l)); }` : ''}
        c += (fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
        gl_FragColor = vec4(c, 1.0);
      }`);
  }
  static works(r) { return !!(r.extensions.get('EXT_color_buffer_float') || r.extensions.get('EXT_color_buffer_half_float')); }
  size(w, h) {
    this.full.setSize(w, h); this.u.uPx.value.set(1 / w, 1 / h);
    for (const t of [...this.near, ...this.soft]) t.setSize(Math.max(1, w >> 2), Math.max(1, h >> 2));
    for (const t of this.wide) t.setSize(Math.max(1, w >> 4), Math.max(1, h >> 4));
  }
  draw(mat, to) { this.mesh.material = mat; this.r.setRenderTarget(to); this.r.render(this.scene, this.cam); }
  soften(from, [a, b], times) {
    const s = this.blur.uniforms; let src = from;
    for (let i = 0; i < times; i++) { s.tIn.value = src.texture; s.uStep.value.set((1 + i) / a.width, 0); this.draw(this.blur, a); s.tIn.value = a.texture; s.uStep.value.set(0, (1 + i) / a.height); this.draw(this.blur, b); src = b; }
  }
  render(scene, cam) {
    const r = this.r, u = this.u;
    r.setRenderTarget(this.full); r.clear(); r.render(scene, cam);
    this.bright.uniforms.tIn.value = this.full.texture; this.draw(this.bright, this.near[1]);
    this.soften(this.near[1], this.near, 2); this.soften(this.near[1], this.wide, 3);
    if (u.uSee.value.z > 0) { this.soften(this.full, this.soft, 2); u.tSoft.value = this.soft[1].texture; }
    Object.assign(u.tIn, { value: this.full.texture }); u.tDepth.value = this.full.depthTexture; u.tNear.value = this.near[1].texture; u.tWide.value = this.wide[1].texture;
    if (this.pick) this.pick.render(r, cam, this.full, u);
    this.draw(this.last, null);
  }
}
