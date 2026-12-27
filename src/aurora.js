// The northern lights. How strong they are follows from the night, the hour and the cloud, so a run always has the same ones.
// They light the land from above, stand mirrored in open water and bare ice, and fill the sky when he looks up.
// Real: seen on about four clear nights in five at Fairbanks, mostly as a quiet band. The strong ones come in bursts, and light the snow well enough to walk by.
import * as THREE from 'three';
import { hash2, clamp, smooth } from './rng.js';

// Everything about tonight's lights at time t: level 0 to 1, and hot, how much pink runs along the lower edge.
export function auroraAt(weather, t) {
  const w = weather.at(t), dark = smooth(-0.1, -0.22, weather.sun(t).alt), clear = (1 - smooth(0.3, 0.75, w.cloud)) * (1 - 0.8 * (w.fog || 0)) * (1 - smooth(0, 0.1, w.rain + (w.snow || 0)));
  if (dark * clear < 0.01) return { level: 0, hot: 0 };
  const n = Math.floor((t - 720) / 1440), h = (t - 720) / 60 - n * 24, dice = k => hash2(n, k, weather.seed + 4177);          // h counts from noon, so one night is one number
  if (dice(1) < 0.2) return { level: 0, hot: 0 };
  let level = (0.12 + 0.2 * dice(2)) * smooth(6, 9, h) * (1 - smooth(16, 18, h)), hot = 0;
  // A burst: up within a quarter of an hour, running for a while, then slow to fade.
  const bursts = dice(3) < 0.3 ? 2 : dice(3) < 0.62 ? 1 : 0;
  for (let i = 0; i < bursts; i++) {
    const at = 8 + 6.5 * dice(10 + i), long = 0.7 + 1.1 * dice(20 + i), k = smooth(at, at + 0.25, h) * (1 - smooth(at + long, at + long + 0.8, h)), top = 0.55 + 0.45 * dice(30 + i);
    if (k * top > level) { level = k * top; hot = smooth(0.7, 0.95, top) * k; }
  }
  return { level: clamp(level, 0, 1) * dark * clear, hot: hot * dark * clear };
}

// uAur: level, pink, time. Shared by the sky and the water.
export const aurora = { uAur: { value: new THREE.Vector3() } };

// Curtains hang along lines that wander east and west, high over the forest. The eye's ray is followed up through them.
export const CURTAINS = steps => `
  float aHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float aNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(aHash(i), aHash(i + vec2(1.0, 0.0)), f.x), mix(aHash(i + vec2(0.0, 1.0)), aHash(i + 1.0), f.x), f.y); }
  vec3 curtains(vec3 d, vec3 how){
    if (how.x < 0.004 || d.y < 0.02) return vec3(0.0);
    vec3 sum = vec3(0.0); float t = how.z, live = 0.35 + 0.65 * how.x;
    float grain = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))); d.xz = mat2(0.788, 0.616, -0.616, 0.788) * d.xz;          // the bands lie across the northwest
   
    for (int i = 0; i < ${steps}; i++) {
      float k = (float(i) + grain) / ${steps}.0, h = 1.0 + 1.1 * k; vec2 p = d.xz / (d.y + 0.05) * h;
      // Slow bends, then folds that run along the band.
      float bend = (aNoise(vec2(p.x * 0.42 + t * 0.020, 3.0)) - 0.5) * 2.1 + (aNoise(vec2(p.x * 1.25 - t * 0.07, 9.0 + t * 0.03)) - 0.5) * 0.95 * live + sin(p.x * 3.1 + t * 0.22 + 4.0 * aNoise(vec2(p.x * 0.6, t * 0.05))) * 0.11 * live;
      float q = p.y + bend, lane = q / 1.55 + 0.35, id = floor(lane), off = (fract(lane) - 0.5) * 1.55;
      float on = smoothstep(0.86 - 0.36 * how.x, 1.08 - 0.30 * how.x, aHash(vec2(id, 5.0)) * 0.35 + 0.65 * aNoise(vec2(p.x * 0.33 + id * 7.0 - t * 0.03, id + t * 0.012)) + 0.28 * how.x);
      float thin = exp(-off * off * 1100.0) + 0.055 * exp(-abs(off) * 8.0);
      float ray = 0.30 + 1.25 * pow(aNoise(vec2(p.x * 11.0 + id * 31.0 + t * 0.5, t * 0.16)), 2.0) + 0.45 * aNoise(vec2(p.x * 37.0 - t * 0.9, id));
      float lift = smoothstep(0.0, 0.07, k) * pow(1.0 - k, 1.35 + 1.2 * (1.0 - how.x));
      vec3 hue = mix(vec3(0.10, 1.0, 0.40), vec3(0.06, 0.66, 0.62), smoothstep(0.18, 0.55, k)); hue = mix(hue, vec3(0.52, 0.16, 0.78), smoothstep(0.42, 0.95, k) * (0.35 + 0.65 * how.x));
      hue = mix(hue, vec3(1.05, 0.25, 0.55), how.y * smoothstep(0.13, 0.03, k) * 0.85);
      sum += hue * thin * ray * lift * on;
    }
    return sum * how.x * (9.5 / ${steps}.0) * smoothstep(0.02, 0.22, d.y);
  }`;

// The sky he sees when he looks up: stars, the lights, and the far forest standing black along the horizon.
export function makeSky() {
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false, toneMapped: false,
    uniforms: { ...aurora, uZenith: { value: new THREE.Color(0.006, 0.011, 0.028) }, uLow: { value: new THREE.Color(0.022, 0.034, 0.058) }, uGain: { value: 1 }, uFar: { value: new THREE.Color(0.006, 0.010, 0.014) } },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = position; vec4 q = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = q.xyww; }',
    fragmentShader: `varying vec3 vDir; uniform vec3 uAur, uZenith, uLow, uFar; uniform float uGain; ${CURTAINS(72)}
      void main(){ vec3 d = normalize(vDir); vec3 c = mix(uLow, uZenith, smoothstep(0.0, 0.55, d.y));
        vec3 lit = curtains(d, uAur);
        // Stars: small and few near the horizon, dimmed where the lights are strong.
        for (int k = 0; k < 2; k++) { float s = k == 0 ? 70.0 : 150.0; vec3 a = abs(d); vec2 f = a.y > max(a.x, a.z) ? d.xz / d.y : a.x > a.z ? d.yz / d.x + 9.0 : d.xy / d.z + 21.0; vec2 g = f * s, i = floor(g); float r = aHash(i + float(k) * 57.0);
          vec2 at = vec2(aHash(i + 3.1), aHash(i + 7.7)) * 0.7 + 0.15; float e = length(fract(g) - at); c += vec3(0.85, 0.92, 1.0) * step(0.90, r) * smoothstep(k == 0 ? 0.13 : 0.17, 0.02, e) * (k == 0 ? 1.1 : 0.35) * (0.3 + 0.7 * aHash(i + 11.0)) * smoothstep(0.03, 0.3, d.y) * (1.0 - 0.6 * min(1.0, lit.g)); }
        c += lit * uGain + vec3(0.02, 0.11, 0.06) * uAur.x * smoothstep(0.55, 0.0, d.y);
        // The far forest: ragged spruce tips against the glow.
        float az = atan(d.x, d.z), hill = 0.030 + 0.030 * aNoise(vec2(az * 3.0, 1.0)) + 0.012 * aNoise(vec2(az * 11.0, 2.0)), u = az * 95.0, tip = 0.0;
        for (int k = 0; k < 2; k++) { float v = u * (1.0 + float(k) * 0.63) + float(k) * 17.3, i = floor(v), tall = 0.35 + 0.65 * aHash(vec2(i, 40.0 + float(k))); tip = max(tip, tall * (1.0 - abs(fract(v) - 0.5) * 2.0 * (0.9 + 0.5 * aHash(vec2(i, 50.0))))); }
        c = mix(c, uFar + vec3(0.0, 0.010, 0.006) * uAur.x, smoothstep(0.0015, -0.0015, d.y - hill - tip * 0.034));
        gl_FragColor = vec4(c, 1.0); }` });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(100, 48, 32), m); mesh.frustumCulled = false; mesh.renderOrder = -10; mesh.visible = false; return mesh;
}
