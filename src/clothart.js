// How a stretched tarp moves and wears: it lifts and snaps in the wind, and rips, burn holes and mended seams are drawn right on the cloth.
import * as THREE from 'three';
import { flapOf, untied } from './canvas.js';

/** Gives cloth its own places: across the ridge line 0 to 1, and from edge to edge 0 to 1. Either a plane of nu by nv, or the rods of its hem as [rod, place, place, point, point] in the order they were joined. */
export function clothUv(geo, nu, nv) {
  const uv = geo.attributes.uv; if (Array.isArray(nu)) {
    const n = uv.count / nu.length, p = geo.attributes.position, off = (i, q) => Math.hypot(p.getX(i) - q[0], p.getY(i) - q[1], p.getZ(i) - q[2]); for (let i = 0; i < uv.count; i++) { const [, a, b, from, to] = nu[Math.floor(i / n)], q = off(i, from) < off(i, to) ? a : b; uv.setXY(i, q[0] / 2 + 0.5, q[1]); }
  } else for (let i = 0; i < uv.count; i++) uv.setXY(i, (i % (nu + 1)) / nu, Math.floor(i / (nu + 1)) / nv);
  return geo;
}
const COMMON = 'uniform vec4 uFlap, uLay, uWear; uniform vec2 uCloth;';          // uFlap: how hard, how far on, how free the edge and the loose corner are. uLay: where the ridge is, where a wall holds it (1 if none). uWear: tear, holes, seam. uCloth: its half length and depth in metres
/** Lets one roof's cloth move. ridge: where the ridge runs, 0 to 1 across. edge: how freely the edge can lift. wall: how far out a wall holds it up. */
export function flapping(m, roof, t, { ridge, long, deep, edge, wall = 1 }) {
  const was = m.onBeforeCompile, key = m.customProgramCacheKey(), kept = roof.flap, u = roof.flap = { uFlap: { value: new THREE.Vector4(kept ? kept.uFlap.value.x : 0, kept ? kept.uFlap.value.y : Math.random() * 90, edge, untied(t) ? 1 : 0) }, uLay: { value: new THREE.Vector4(ridge, wall, 0, 0) }, uWear: { value: new THREE.Vector4(t.tear || 0, t.holes || 0, t.seam || 0, 0) }, uCloth: { value: new THREE.Vector2(long, deep) } };
  m.onBeforeCompile = s => {
    was(s); Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${COMMON} varying vec2 vCloth;`).replace('#include <begin_vertex>', `#include <begin_vertex>
      vCloth = uv; { float a = uv.x * 2.0 - 1.0, k = uv.y - uLay.x, d = abs(k) / (k > 0.0 ? 1.0 - uLay.x : max(uLay.x, 0.001)), q = uFlap.y;
        float belly = sin(3.1416 * min(1.0, d / uLay.y)) * (1.0 - a * a * a * a) * 0.075, rim = smoothstep(uLay.y * 0.75, 1.0, d) * d * d * (1.0 - a * a) * uFlap.z * 0.15, corner = k > 0.0 ? smoothstep(0.25, 1.0, a) * smoothstep(0.35, 1.0, d) * uFlap.w * 0.30 : 0.0;
        // It bellies up, then snaps back. Small fast ripples run along the edge.
        float slow = 0.55 + 0.45 * sin(q + a * 2.6 + k * 3.0), fast = sin(q * 2.7 - a * 5.5 + d * 3.0) * 0.5 + sin(q * 4.3 + a * 8.5) * 0.2;
        transformed.y += uFlap.x * (belly * slow + rim * (slow + fast) + belly * 0.22 * fast + corner * (0.9 * slow + 0.8 * fast)); }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${COMMON} varying vec2 vCloth;`).replace('#include <color_fragment>', `#include <color_fragment>
      { float a = vCloth.x * 2.0 - 1.0, k = vCloth.y - uLay.x, d = k / (1.0 - uLay.x), x = a * uCloth.x, y = k * uCloth.y / (1.0 - uLay.x);
        // One line on every tarp, running in from the edge, where a rip goes or where it was mended.
        float line = x - uCloth.x * 0.42 - 0.05 * sin(d * 9.0 + 1.0) - 0.022 * sin(d * 31.0), into = 1.0 - d, rough = 0.012 * sin(d * 83.0) + 0.008 * sin(d * 47.0 + 2.0);
        if (uWear.x > 0.005 && k > 0.0) { float len = 0.06 + uWear.x * 0.95, w = (0.018 + 0.17 * uWear.x * (1.0 - into / len)) * step(into, len) - 0.002 + rough * step(into, len); if (into < len && abs(line) < w) discard; if (into < len + 0.02 && abs(line) < w + 0.03) diffuseColor.rgb *= 0.5; }
        else if (uWear.z > 0.005 && k > 0.0) { float len = 0.06 + uWear.z * 0.95; if (into < len) { if (abs(line) < 0.010) diffuseColor.rgb *= 0.35; else if (abs(line) < 0.042 && fract(y * 9.0) < 0.28) diffuseColor.rgb = vec3(0.25, 0.20, 0.12); } }
        for (int i = 0; i < 10; i++) { float n = float(i); if (n >= ceil(uWear.y * 14.0)) break; vec2 h = fract(vec2(n * 0.7549 + 0.21, n * 0.5698 + 0.37)); vec2 at = vec2((h.x * 1.7 - 0.85) * uCloth.x, (0.15 + h.y * 0.75) * uCloth.y); float r = length(vec2(x, y) - at), big = 0.028 + 0.020 * fract(n * 0.37) + 0.004 * sin(atan(y - at.y, x - at.x) * 3.0 + n) + 0.002 * sin(atan(y - at.y, x - at.x) * 7.0); if (r < big) discard; if (r < big + 0.035) diffuseColor.rgb *= mix(0.12, 1.0, smoothstep(big, big + 0.035, r)); } }`);
  };
  m.customProgramCacheKey = () => 'flap ' + key;
}
/** Once a frame. The movement speeds up and slows down with the gusts, and never jumps. */
export function blow(u, g, t, dt, view) {
  const want = Math.hypot(t.x - g.p.x, t.z - g.p.z) < 45 ? flapOf(g, t) * (0.65 + 0.7 * (view.gust ?? 0.5)) : 0, f = u.uFlap.value;
  f.x += (want - f.x) * (1 - Math.exp(-dt * 2)); f.y = (f.y + dt * (1.6 + f.x * 7)) % 6283.1853;
}
