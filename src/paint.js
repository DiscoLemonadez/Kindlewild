// Wood and stone painted like the trees: three flat tones that follow the grain, lit from above in clear steps instead of a smooth, plastic shine.
// lo and hi are how dark and light the grain picture is; deep, mid and top are the paints.
export const PAINTS = {
  log: { lo: 0.10, hi: 0.27, deep: [0.050, 0.031, 0.018], mid: [0.118, 0.077, 0.044], top: [0.200, 0.142, 0.086] },
  dead: { lo: 0.10, hi: 0.27, deep: [0.075, 0.059, 0.043], mid: [0.165, 0.137, 0.104], top: [0.262, 0.226, 0.176] },
  green: { lo: 0.02, hi: 0.10, deep: [0.030, 0.019, 0.011], mid: [0.076, 0.050, 0.029], top: [0.128, 0.087, 0.052] },
  cut: { lo: 0.22, hi: 0.36, deep: [0.205, 0.118, 0.052], mid: [0.330, 0.207, 0.099], top: [0.430, 0.288, 0.150] },
  stone: { lo: 0.10, hi: 0.27, deep: [0.050, 0.052, 0.045], mid: [0.108, 0.109, 0.094], top: [0.168, 0.166, 0.142] },
  litter: { lo: 0.10, hi: 0.27, deep: [0.032, 0.021, 0.013], mid: [0.070, 0.047, 0.028], top: [0.120, 0.083, 0.050] },
};
const v = a => `vec3(${a.map(x => x.toFixed(4)).join(', ')})`;
/** Rewrites one shader. Needs a map and normals. */
export function paintShader(s, name) {
  const p = PAINTS[name];
  s.fragmentShader = s.fragmentShader
    .replace('#include <map_fragment>', `#include <map_fragment>
      { float l = dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)), t = clamp((l - ${p.lo.toFixed(3)}) / ${(p.hi - p.lo).toFixed(3)}, 0.0, 1.0);
        // The side turned up catches the light, the side turned down falls into shade.
        float up = dot(normalize(vNormal), normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz));
        t = t * 0.62 + 0.19 + 0.30 * smoothstep(0.42, 0.56, up) - 0.34 * (1.0 - smoothstep(-0.16, 0.02, up));
        vec3 c = mix(${v(p.deep)}, ${v(p.mid)}, smoothstep(0.24, 0.36, t)); c = mix(c, ${v(p.top)}, smoothstep(0.60, 0.74, t)); diffuseColor.rgb = c; }`)
    // The evening sky must not turn wood and stone purple, nor the fire turn them pink.
    .replace('#include <opaque_fragment>', `{ float l = dot(outgoingLight, vec3(0.3, 0.6, 0.1)); outgoingLight.b = min(outgoingLight.b, l * 1.12); outgoingLight.r = min(outgoingLight.r, l * 1.55); }
#include <opaque_fragment>`);
}
export function painted(m, name) { m.onBeforeCompile = s => paintShader(s, name); m.customProgramCacheKey = () => 'paint ' + name; m.userData.paint = name; return m; }
