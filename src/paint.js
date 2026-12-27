import * as THREE from 'three';
import { STYLE } from './style.js';
// A step between two tones: hard as cut paper in the drawn look, or a slow roll of light.
const step = (a, b, wide) => { const m = (a + b) / 2, h = (b - a) / 2 + STYLE.smooth * wide; return `${(m - h).toFixed(3)}, ${(m + h).toFixed(3)}`; };

// Wood and stone painted like the trees: three flat tones that follow the grain, lit from above in clear steps instead of a smooth, plastic shine.
// lo and hi are how dark and light the grain picture is; deep, mid and top are the paints.
export const PAINTS = {
  log: { lo: 0.10, hi: 0.27, deep: [0.050, 0.031, 0.018], mid: [0.118, 0.077, 0.044], top: [0.200, 0.142, 0.086] },
  dead: { lo: 0.10, hi: 0.27, deep: [0.075, 0.059, 0.043], mid: [0.165, 0.137, 0.104], top: [0.262, 0.226, 0.176] },
  green: { lo: 0.02, hi: 0.10, deep: [0.030, 0.019, 0.011], mid: [0.076, 0.050, 0.029], top: [0.128, 0.087, 0.052] },
  cut: { lo: 0.22, hi: 0.36, deep: [0.205, 0.118, 0.052], mid: [0.330, 0.207, 0.099], top: [0.430, 0.288, 0.150] },
  fresh: { lo: 0.06, hi: 0.26, deep: [0.480, 0.275, 0.110], mid: [0.720, 0.465, 0.215], top: [0.840, 0.620, 0.350] },
  stone: { lo: 0.10, hi: 0.27, deep: [0.050, 0.052, 0.045], mid: [0.108, 0.109, 0.094], top: [0.168, 0.166, 0.142] },
  birch: { lo: 0.20, hi: 0.60, deep: [0.085, 0.076, 0.062], mid: [0.270, 0.250, 0.208], top: [0.410, 0.385, 0.325] },
  // the places: burnt wood, logs gone grey, sticks a beaver has stripped, lake mud, turf, peat moss, rust, tin, chert, slate and dry dust
  char: { lo: 0.10, hi: 0.27, deep: [0.010, 0.009, 0.008], mid: [0.024, 0.022, 0.019], top: [0.058, 0.054, 0.047] },
  old: { lo: 0.10, hi: 0.27, deep: [0.048, 0.043, 0.032], mid: [0.104, 0.096, 0.074], top: [0.168, 0.158, 0.124] },
  peeled: { lo: 0.10, hi: 0.27, deep: [0.110, 0.078, 0.046], mid: [0.240, 0.182, 0.114], top: [0.370, 0.300, 0.200] },
  mud: { lo: 0.03, hi: 0.13, deep: [0.028, 0.021, 0.013], mid: [0.056, 0.042, 0.026], top: [0.090, 0.069, 0.044] },
  sod: { lo: 0.05, hi: 0.13, deep: [0.030, 0.038, 0.016], mid: [0.050, 0.065, 0.025], top: [0.072, 0.088, 0.034] },
  peat: { lo: 0.06, hi: 0.11, deep: [0.054, 0.040, 0.018], mid: [0.104, 0.086, 0.030], top: [0.146, 0.136, 0.044] },
  rust: { lo: 0.10, hi: 0.27, deep: [0.042, 0.022, 0.012], mid: [0.116, 0.056, 0.026], top: [0.196, 0.106, 0.052] },
  tin: { lo: 0.10, hi: 0.27, deep: [0.066, 0.066, 0.058], mid: [0.165, 0.163, 0.142], top: [0.300, 0.296, 0.258] },
  flint: { lo: 0.10, hi: 0.27, deep: [0.012, 0.013, 0.012], mid: [0.031, 0.032, 0.029], top: [0.080, 0.082, 0.074] },
  slate: { lo: 0.10, hi: 0.27, deep: [0.038, 0.043, 0.040], mid: [0.074, 0.083, 0.077], top: [0.120, 0.131, 0.121] },
  dust: { lo: 0.03, hi: 0.13, deep: [0.082, 0.068, 0.047], mid: [0.124, 0.106, 0.076], top: [0.160, 0.140, 0.102] },
  litter: { lo: 0.10, hi: 0.27, deep: [0.032, 0.021, 0.013], mid: [0.070, 0.047, 0.028], top: [0.120, 0.083, 0.050] },
};
// The season, shared by everything that is drawn: snow depth in metres, frost, leaves and flowers left (1 to 0), how fresh and green the leaves are in spring and early summer, ice in metres, up to four fires that keep the ground bare (x, z, how far), and up to three floors under a roof (x, z, half their width and depth, or for a round one its radius and -1).
if (STYLE.calm) Object.assign(PAINTS, { birch: { lo: 0.20, hi: 0.70, deep: [0.060, 0.054, 0.046], mid: [0.205, 0.192, 0.166], top: [0.315, 0.300, 0.262] }, cut: { lo: 0.16, hi: 0.46, deep: [0.120, 0.080, 0.044], mid: [0.215, 0.152, 0.088], top: [0.310, 0.232, 0.145] } });
export const season = { uSnow: { value: 0 }, uFrost: { value: 0 }, uLeaves: { value: 1 }, uBloom: { value: 1 }, uGreen: { value: 0 }, uIce: { value: 0 }, uHearth: { value: [0, 0, 0, 0].map(() => new THREE.Vector4()) }, uFloor: { value: [0, 0, 0].map(() => new THREE.Vector4()) } };
export const LAND = `uniform float uSnow, uFrost; uniform vec4 uHearth[4]; uniform vec4 uFloor[3]; varying vec4 vLand;
  float lump(vec3 p){ vec3 q = vec3(p.x * 0.8 + p.z * 0.6, p.y, p.z * 0.8 - p.x * 0.6); return 0.5 + 0.20 * sin(p.x * 5.1 + 2.3 * sin(p.z * 3.3 + p.y * 2.1)) + 0.17 * sin(q.z * 8.9 + p.y * 4.3 + 2.6 * sin(q.x * 6.1)) + 0.13 * sin(q.x * 17.0 + 3.0 * sin(q.z * 13.0 + p.y * 9.0)); }
  float thaw(vec2 p, float ragged){ float m = 0.0; for (int i = 0; i < 4; i++) if (uHearth[i].z > 0.0) m = max(m, 1.0 - smoothstep(uHearth[i].z * 0.62, uHearth[i].z, distance(p, uHearth[i].xy) + ragged)); for (int i = 0; i < 3; i++) if (uFloor[i].z > 0.0) { vec2 e = abs(p - uFloor[i].xy) - uFloor[i].zw; if (uFloor[i].w < 0.0) e = vec2(distance(p, uFloor[i].xy) - uFloor[i].z); m = max(m, 1.0 - smoothstep(-0.02, 0.12, max(e.x, e.y))); } return m; }`;
export const SNOW = 'vec3(0.60, 0.64, 0.70)';
// Turns what is there into snow, under the same light. The fire warms it to peach, never to raw orange, and red light over blue shade never turns it violet.
export const whiten = (amount, white = SNOW) => `{ vec3 k = (reflectedLight.directDiffuse + reflectedLight.indirectDiffuse) / max(diffuseColor.rgb, vec3(0.004)); k.b = max(k.b, k.r * 0.34); k.g = max(k.g, max(k.r * 0.60, (k.r + k.b) * 0.465)); outgoingLight = mix(outgoingLight, k * ${white}, ${amount}); }`;
/** Snow lying on whatever faces up, and frost on low things. patch: how broken up it lies. first and hold: how flat a face must be to keep the first snow, and deep snow. low: frost only reaches this far up. hem: the darker edge of a cloth stays bare. glow: how much of a fire's warmth it takes on. */
export function snowOn(s, { patch = 0.7, first = 0.96, hold = 0.52, low = 1.6, most = 0.90, hem = false, glow = 0 } = {}) {
  Object.assign(s.uniforms, season);
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec4 vLand;\n#ifndef USE_INSTANCING\n attribute float aSnow;\n#endif').replace('#include <begin_vertex>', `#include <begin_vertex>
    #ifdef USE_INSTANCING
      vLand = vec4((instanceMatrix * vec4(position, 1.0)).xyz, position.y * length(instanceMatrix[1].xyz));
    #else
      vLand = vec4((modelMatrix * vec4(position, 1.0)).xyz, aSnow > 1.5 ? 2.0 : aSnow > 0.5 ? 0.3 : 99.0);
    #endif`);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + LAND).replace('#include <opaque_fragment>', `
    if (uSnow + uFrost > 0.001 && vLand.w < 90.0) { float rise = dot(normalize(vNormal), normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz)), bit = lump(vLand.xyz * 1.3), clear = 1.0 - thaw(vLand.xz, 0.0) * step(vLand.w, 1.5);
      float edge = mix(${first.toFixed(3)}, ${hold.toFixed(3)}, smoothstep(0.0, 0.22, uSnow)), lies = smoothstep(edge - 0.055, edge + 0.055, rise + (bit - 0.5) * ${patch.toFixed(3)}) * smoothstep(0.0, 0.025, uSnow) * clear${hem ? ' * smoothstep(0.74, 0.90, vColor.r)' : ''};
      float sunny = dot(reflectedLight.directDiffuse, vec3(0.33)) / max(dot(diffuseColor.rgb, vec3(0.33)), 0.004);
      float rime = uFrost * (1.0 - smoothstep(${(low * 0.4).toFixed(2)}, ${low.toFixed(2)}, vLand.w)) * smoothstep(-0.2, 0.7, rise + (bit - 0.5) * 0.5) * (1.0 - smoothstep(0.25, 1.1, sunny) * 0.8) * clear;
      ${whiten('rime * 0.26')} ${whiten(`lies * ${most.toFixed(2)}`, SNOW + ' * (0.88 + 0.22 * bit)')}
      ${glow ? `{ float w = 0.0; for (int i = 0; i < 4; i++) if (uHearth[i].z > 0.0) w = max(w, uHearth[i].w * (1.0 - smoothstep(1.2, 5.5, distance(vLand.xz, uHearth[i].xy)))); outgoingLight += vec3(1.0, 0.50, 0.17) * w * ${glow.toFixed(3)} * smoothstep(0.01, 0.08, uSnow) * (0.6 + 0.8 * bit); }` : ''} }
#include <opaque_fragment>`);
}
/** Snow alone, for a material without paint. */
export function snowed(m, o) { m.onBeforeCompile = s => snowOn(s, o); m.customProgramCacheKey = () => 'snowed ' + JSON.stringify(o || 0); m.userData.snowed = o || {}; return m; }
const v = a => `vec3(${a.map(x => x.toFixed(4)).join(', ')})`;
// Red and blue without green is pink or purple, so green always keeps up with them. Cold light may stay a little bluer.
const GREEN = c => `${c}.g = max(${c}.g, max(${c}.r, ${c}.b) * 0.57); ${c}.b = min(${c}.b, ${c}.g * mix(0.95, 0.84, smoothstep(0.9, 1.15, ${c}.r / max(${c}.g, 0.0001))));`;
/** Rewrites one shader. Needs a map and normals. */
export function paintShader(s, name) {
  const p = PAINTS[name];
  s.fragmentShader = s.fragmentShader
    .replace('#include <map_fragment>', `#include <map_fragment>
      { float l = dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)), l0 = l, t = clamp((l - ${p.lo.toFixed(3)}) / ${(p.hi - p.lo).toFixed(3)}, 0.0, 1.0);
        // The side turned up catches the light, the side turned down falls into shade.
        float up = dot(normalize(vNormal), normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz));
        t = t * ${(0.62 + 0.10 * STYLE.smooth).toFixed(3)} + ${(0.19 - 0.05 * STYLE.smooth).toFixed(3)} + ${(0.30 - 0.10 * STYLE.smooth).toFixed(3)} * smoothstep(${step(0.42, 0.56, 0.40)}, up) - 0.34 * (1.0 - smoothstep(${step(-0.16, 0.02, 0.35)}, up));
        vec3 c = mix(${v(p.deep)}, ${v(p.mid)}, smoothstep(${step(0.24, 0.36, 0.18)}, t)); c = mix(c, ${v(p.top)}, smoothstep(${step(0.60, 0.74, 0.18)}, t)); diffuseColor.rgb = c; }`)
    // The evening sky must not turn wood and stone purple, nor the fire turn them pink.
    .replace('#include <opaque_fragment>', `{ float l = dot(outgoingLight, vec3(0.3, 0.6, 0.1)); outgoingLight.b = min(outgoingLight.b, l * 0.92); outgoingLight.r = min(outgoingLight.r, l * 1.55); ${GREEN('outgoingLight')} }
#include <opaque_fragment>`);
}
export function painted(m, name) { m.onBeforeCompile = s => { paintShader(s, name); snowOn(s); }; m.customProgramCacheKey = () => 'paint ' + name; m.userData.paint = name; return m; }
/** The same paint for things without a picture: their own flat colour, a dark one below and a light one above, with a brushed edge between. Joined shapes bring their own place for the brush (aBrush). fine: size of the brush marks. */
export function brushed(m, fine = 1, snow = false) {
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aBrush; varying vec3 vBrush;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBrush = aBrush.w > 1.5 ? aBrush.xyz : position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vBrush;').replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 q = vBrush * ${fine.toFixed(3)}; float up = dot(normalize(vNormal), normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz));
        #ifdef DOUBLE_SIDED
          up = abs(up);
        #endif
        up += 0.15 * sin(q.x * 23.0 + 2.2 * sin(q.z * 17.0 + q.y * 9.0)) + 0.09 * sin(q.z * 61.0 + q.y * 47.0 + 2.0 * sin(q.x * 31.0));
        ${STYLE.smooth ? `up = up - ${(0.6 * STYLE.smooth).toFixed(2)} * (0.15 * sin(q.x * 23.0 + 2.2 * sin(q.z * 17.0 + q.y * 9.0)) + 0.09 * sin(q.z * 61.0 + q.y * 47.0 + 2.0 * sin(q.x * 31.0)));
        float weave = fract(sin(dot(floor(vBrush * 190.0), vec3(12.99, 78.23, 37.72))) * 43758.5) - 0.5, fold = sin(q.x * 9.0 + 2.0 * sin(q.y * 3.1 + q.z * 5.0)) * sin(q.y * 7.0 + 1.7 * sin(q.x * 4.3)); diffuseColor.rgb *= 1.0 + ${(0.22 * STYLE.detail).toFixed(2)} * weave + ${(0.12 * STYLE.detail).toFixed(2)} * fold;` : ''}
        diffuseColor.rgb *= mix(mix(0.42, 0.86, smoothstep(${step(-0.10, 0.02, 0.45)}, up)), ${(1.28 - 0.12 * STYLE.smooth).toFixed(2)}, smoothstep(${step(0.66, 0.76, 0.45)}, up)); }`)
      // Sky and fire may tint it only a little.
      .replace('#include <opaque_fragment>', `{ vec3 k = outgoingLight / max(diffuseColor.rgb, vec3(0.002)); float l = dot(k, vec3(0.3, 0.6, 0.1)); k.b = min(k.b, l * 0.92); k.r = min(k.r, l * 1.55); ${GREEN('k')} outgoingLight = k * diffuseColor.rgb; }
#include <opaque_fragment>`);
    if (snow) snowOn(s, { patch: 0.35, ...(snow === true ? {} : snow) });
  };
  m.customProgramCacheKey = () => 'brush ' + fine + JSON.stringify(snow); m.userData.brush = fine; m.userData.brushSnow = snow; return m;
}
