// The drawn look for people: solid colours and a thin dark line, like an illustration.
// The whole figure takes one light at a time, so he stays flat but still darkens at dusk and warms by a fire.
import * as THREE from 'three';

const INK = new THREE.Color(0x3a2a1c), width = { value: 0.016 };
// The light one figure stands in. The character has one, and a pack set down has its own.
export const newLight = () => ({ tone: { value: new THREE.Color(1, 1, 1) }, ink: { value: INK.clone() }, line: null, fresh: true });
const stencil = { stencilWrite: true, stencilRef: 1, stencilZPass: THREE.ReplaceStencilOp };       // keeps the see-through outline off the visible parts

// One solid colour, times the light he stands in.
export function flatPaint(rgb, { tone }) {
  const m = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(rgb[0], rgb[1], rgb[2]), ...stencil });
  m.onBeforeCompile = s => { s.uniforms.uTone = tone; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uTone;').replace('#include <opaque_fragment>', 'outgoingLight *= uTone;\n#include <opaque_fragment>'); };
  return m;
}
// The line is the same shape pushed out a little and drawn from behind.
function lineFor(light) {
  if (light.line) return light.line;
  const line = light.line = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.BackSide, ...stencil });
  line.onBeforeCompile = s => {
    s.uniforms.uWide = width; s.uniforms.uInk = light.ink;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uWide;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += normalize(normal) * uWide;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uInk;').replace('#include <opaque_fragment>', 'outgoingLight = uInk;\n#include <opaque_fragment>');
  };
  return line;
}
export function outline(mesh, parent, light) {
  const line = lineFor(light);
  const o = mesh.isSkinnedMesh ? new THREE.SkinnedMesh(mesh.geometry, line) : new THREE.Mesh(mesh.geometry, line);
  o.renderOrder = mesh.renderOrder; if (mesh.isSkinnedMesh) { o.frustumCulled = false; parent.add(o); o.bind(mesh.skeleton, mesh.bindMatrix); } else mesh.add(o);
  return o;
}

// Hold a light to a top brightness as the eye sees it, keeping its hue.
const cap = (c, most) => { const seen = 0.3 * c.r + 0.59 * c.g + 0.11 * c.b; return seen > most ? c.multiplyScalar(most / seen) : c; };
const glow = new THREE.Color(), add = new THREE.Color(), want = new THREE.Color(), white = new THREE.Color(1, 0.8, 0.45);     // firelight is eased toward white, or flat colours turn pure red
/** Call once a frame, after the lights are set. shade: 0 in the open, 1 in deep shade. metresPerPixel keeps the line even at every zoom. */
export function lightFigure(light, { sky, sun, lamps }, at, shade, metresPerPixel, dt) {
  want.copy(sky.color).multiplyScalar(0.72).add(add.copy(sky.groundColor).multiplyScalar(0.28)).multiplyScalar(sky.intensity);
  want.add(add.copy(sun.color).multiplyScalar(sun.intensity * 0.62 * (1 - 0.8 * shade)));
  want.multiplyScalar(1.15 / Math.PI); cap(want, 1.2);
  glow.setRGB(0, 0, 0);
  for (const l of lamps) if (l.intensity > 0) { const d = Math.max(0.9, l.position.distanceTo(at)), r = Math.min(1, d / l.distance); glow.add(add.copy(l.color).lerp(white, 0.4).multiplyScalar(1.2 * l.intensity * Math.pow(d, -l.decay) * (1 - r ** 4) ** 2)); }
  want.add(cap(glow, 1.0)); cap(want, 1.25);
  const { tone, ink } = light; tone.value.lerp(want, light.fresh ? 1 : Math.min(1, dt * 6)); light.fresh = false;                                       // light changes glide as he moves, never jump
  ink.value.copy(INK).multiplyScalar(Math.min(1, 0.25 + 0.75 * Math.max(tone.value.r, tone.value.g, tone.value.b)));
  width.value = Math.min(0.022, Math.max(0.007, metresPerPixel * 1.25));
}

// The pack, worn or standing on the ground. show says which extra parts are on it.
export function drawPack({ nodes, roots }, light, show) {
  const paints = {}, parts = {}, meshes = [];
  const build = i => {
    const n = nodes[i], o = parts[n.name] = new THREE.Group(); o.name = n.name; o.position.set(...n.at);
    for (const p of n.parts) { const m = new THREE.Mesh(p.geo, paints[p.mat] ||= flatPaint(p.tone, light)); m.castShadow = m.receiveShadow = true; m.renderOrder = 3; o.add(m); meshes.push(m); }
    n.kids.forEach(k => o.add(build(k))); return o;
  };
  const group = build(roots[0]);
  for (const m of meshes) outline(m, group, light);
  return { group, parts, meshes, show(what) { for (const k in what) if (parts[k]) parts[k].visible = what[k]; if (what.rollTone) paints.bedroll.color.setRGB(...what.rollTone); } };
}
