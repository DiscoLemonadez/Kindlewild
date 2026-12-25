// The drawn look for people: a thin dark line and three flat tones of each colour, like an illustration.
// The whole figure takes one light at a time, from one side, so he stays simple but still darkens at dusk and warms by a fire.
import { holds } from './rooms.js';
import * as THREE from 'three';
import { STYLE } from './style.js';

const INK = new THREE.Color(0x3a2a1c), width = { value: 0.016 };
// The light one figure stands in. The character has one, and a pack set down has its own.
export const newLight = () => ({ tone: { value: new THREE.Color(1, 1, 1) }, ink: { value: INK.clone() }, from: { value: new THREE.Vector3(0.5, 0.8, 0.3).normalize() }, soft: { value: 0 }, line: null, fresh: true });
const stencil = { stencilWrite: true, stencilRef: 1, stencilZPass: THREE.ReplaceStencilOp };       // keeps the see-through outline off the visible parts

// What each part of the body wears, painted on by place: zip and pockets, worn knees, boot soles, eyes.
export const WEAR = { plain: 0, jacket: 1, sweater: 2, shirt: 3, pants: 4, boots: 5, skin: 6, asleep: 7, hat: 8, fur: 9, robe: 10, under: 11, socks: 12 };
// Measured on the body as it was built: x to his left, y up from the soles, z forward, in metres.
const DETAIL = `
  float ax = abs(vB.x), front = step(0.02, vB.z), chest = step(ax, 0.185), d = 1.0;
  if (uWear > 0.5 && uWear < 1.5) {                       // canvas jacket: yoke, zip, two pockets, hem and cuffs
    if (vB.y > 1.36) d = 0.80;
    if ((chest > 0.5 && vB.y < 0.862) || (ax > 0.21 && vB.y < 0.885)) d = 0.74;
    if (front * chest > 0.5) { if (ax < 0.009) d = 0.50; float flap = box(vec2(ax, vB.y), vec2(0.105, 1.00), vec2(0.048, 0.016)), pocket = box(vec2(ax, vB.y), vec2(0.105, 0.955), vec2(0.048, 0.060)); if (pocket < 0.0) d = 0.88; if (abs(pocket) < 0.005 || flap < 0.0) d = 0.62; }
  } else if (uWear > 1.5 && uWear < 2.5) {                // sweater: knitted bands at the hem, cuffs and chest
    if ((chest > 0.5 && vB.y < 0.875) || (ax > 0.21 && vB.y < 0.90)) d = 0.78 + 0.10 * step(0.0, sin(vB.x * 260.0));
    if (abs(vB.y - 1.285) < 0.018 || abs(vB.y - 1.225) < 0.007) d = 0.74;
  } else if (uWear > 2.5 && uWear < 3.5) {                // shirt: a front edge with buttons, and a collar
    if (front * chest > 0.5) { if (abs(vB.x - 0.016) < 0.004) d = 0.66; if (length(vec2(vB.x, mod(vB.y, 0.095) - 0.047)) < 0.0085) d = 1.7; }
    if ((ax > 0.21 && vB.y < 0.885) || vB.y > 1.475) d = 0.80;
  } else if (uWear > 3.5 && uWear < 4.5) { if (front > 0.5 && box(vec2(ax, vB.y), vec2(0.10, 0.50), vec2(0.055, 0.075)) < 0.0) d = 1.18; }
  else if (uWear > 4.5 && uWear < 5.5) { if (vB.y < 0.035) d = 0.55; else if (vB.y > 0.215) d = 1.5; }
  else if (uWear > 5.5 && uWear < 7.5) { if (vB.y > 1.6 && vB.z > 0.05) { vec2 e = vec2(ax - 0.040, vB.y - 1.752); if (uWear < 6.5 ? length(e * vec2(1.0, 0.8)) < 0.0125 : abs(e.y) < 0.004 && abs(e.x) < 0.016) d = 0.12; } }
  else if (uWear > 8.5) {                                 // fur: short strokes lying downward, and on the robe the seams between skins
    float w = atan(vB.x, vB.z) * 0.16, row = floor(vB.y / 0.034); vec2 q = vec2(w + row * 0.0067 + vB.y * 0.12, vB.y); float col = floor(q.x / 0.013), r = fract(sin(col * 12.99 + row * 78.23) * 43758.5);
    vec2 in_ = vec2(fract(q.x / 0.013) - 0.5, fract(q.y / 0.034)); if (abs(in_.x) < 0.34 * in_.y) d = r < 0.34 ? 0.70 : r > 0.78 ? 1.26 : 1.0;
    if (uWear > 9.5) { float seam = min(abs(mod(vB.y + 0.012 * sin(vB.x * 23.0), 0.36) - 0.18), abs(abs(vB.x + 0.012 * sin(vB.y * 21.0)) - 0.13)); if (seam < 0.006) d = 0.58; }
  } else if (uWear > 7.5) { if (vB.y < 1.808) d = 0.74; }
  outgoingLight *= d;`;
// The same for the reshaped man, whose clothes are cut separately. Only seams, cuffs and edges: folds are in his shape.
const HEAD = STYLE.man === 'real' ? [0.0325, 1.766, 1] : [0.0345, 1.777, 1.12];
const FITTED = `
  float ax = abs(vB.x), front = step(0.02, vB.z), d = 1.0, cuff = step(0.205, ax) * (1.0 - step(0.918, vB.y)), px = length(fwidth(vB));
  #define INK(dist, wide, dark) d = mix(d, dark, 1.0 - smoothstep(wide - 0.5 * px, wide + 0.9 * px, abs(dist)))
  #define BELOW(edge, dark) d = mix(dark, d, smoothstep(edge - px, edge + px, vB.y))
  if (uWear > 0.5 && uWear < 1.5) {                       // canvas jacket: a front edge, two pocket flaps, a hem
    if (ax < 0.21) { BELOW(0.850, 0.86); } d = mix(d, 0.82, cuff); if (vB.y > 1.578 && ax < 0.10) d = 0.88;
    if (front > 0.5 && ax < 0.20) { INK(vB.x - 0.014, 0.0022, 0.62); INK(max(abs(ax - 0.104) - 0.052, abs(vB.y - 0.976)), 0.0026, 0.70); }
  } else if (uWear > 1.5 && uWear < 2.5) {                // sweater: a plainer band at the hem, cuffs and neck
    d = mix(1.0, 0.86, (vB.y < 0.925 && ax < 0.20) || vB.y > 1.572 ? 1.0 : cuff);
  } else if (uWear > 2.5 && uWear < 3.5) {                // shirt
    if (front > 0.5 && ax < 0.06 && vB.y < 1.57) { INK(vB.x - 0.016, 0.0018, 0.74); INK(length(vec2(vB.x, mod(vB.y, 0.092) - 0.046)), 0.0055, 1.5); }
    d = mix(d, 0.86, cuff); if (vB.y > 1.572 && ax < 0.10) d = 0.90;
  } else if (uWear > 3.5 && uWear < 4.5) { BELOW(0.085, 0.88); }
  else if (uWear > 4.5 && uWear < 5.5) { BELOW(0.026, 0.58); if (vB.z > 0.02 && vB.y > 0.075 && abs(ax - 0.109) < 0.016) d *= 1.0 + 0.5 * smoothstep(0.2, 0.8, sin(vB.y * 330.0)) * (1.0 - smoothstep(0.004, 0.012, px)); }
  else if (uWear > 5.5 && uWear < 7.5) { if (vB.y > 1.6 && vB.z > 0.05) { vec2 e = vec2(ax - ${HEAD[0]}, vB.y - ${HEAD[1]}) / ${HEAD[2].toFixed(2)}; if (uWear < 6.5) { INK(length(e * vec2(0.8, 1.25)), 0.0085, 0.16); } else { INK(max(abs(e.y) * 4.0, abs(e.x)), 0.012, 0.2); } } }
  else if (uWear > 10.5 && uWear < 11.5) {                // long underwear, one piece, buttoned to the waist
    if (front > 0.5 && ax < 0.05 && vB.y > 1.0 && vB.y < 1.56) { INK(vB.x - 0.013, 0.0016, 0.80); INK(length(vec2(vB.x, mod(vB.y, 0.085) - 0.042)), 0.005, 0.62); }
    if (cuff > 0.5 || vB.y > 1.572 || vB.y < 0.125) d = 0.88;
  } else if (uWear > 11.5) { BELOW(0.03, 0.84); }
  outgoingLight *= d;`;
// One colour in three flat tones, lit from where the light comes from, times the light he stands in.
export function flatPaint(rgb, { tone, from, soft }, wear = WEAR.plain, fitted = false) {
  const m = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(rgb[0], rgb[1], rgb[2]), ...stencil }), wears = m.userData.wear = { value: wear };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uTone: tone, uFrom: from, uSoft: soft, uWear: wears });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vN, vB;').replace('#include <project_vertex>', `#include <project_vertex>
      vB = position;
      #ifdef USE_SKINNING
        vN = transformedNormal;
      #else
        vN = normalMatrix * normal;
      #endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform vec3 uTone, uFrom; uniform float uSoft, uWear; varying vec3 vN, vB;
      float box(vec2 p, vec2 c, vec2 h){ vec2 d = abs(p - c) - h; return max(d.x, d.y); }`).replace('#include <opaque_fragment>', `{
        vec3 n = normalize(vN); float up = dot(n, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz)), lit = dot(n, (viewMatrix * vec4(uFrom, 0.0)).xyz);
        float t = lit * 0.7 + up * 0.35${fitted ? '' : ' + 0.05 * sin(vB.y * 31.0 + vB.x * 17.0) + 0.04 * sin(vB.x * 43.0 - vB.z * 29.0)'};       // a hand-drawn waver along the edge of each tone
        float k = ${fitted ? 'mix(mix(0.62, 1.0, smoothstep(-0.22, 0.14, t)), 1.24, smoothstep(0.62, 0.94, t))' : 'mix(mix(0.60, 1.0, smoothstep(-0.10, 0.02, t)), 1.32, smoothstep(0.72, 0.84, t))'}; ${STYLE.smooth ? `k = mix(k, 0.50 + 0.82 * smoothstep(-0.55, 1.05, t), ${STYLE.smooth.toFixed(2)}); { float weave = fract(sin(dot(floor(vB * 210.0), vec3(12.99, 78.23, 37.72))) * 43758.5) - 0.5, fold = sin(vB.y * 19.0 + 2.2 * sin(vB.x * 15.0 + vB.z * 11.0)) * sin(vB.x * 26.0 + 1.7 * sin(vB.y * 12.0)); float cloth = ${fitted ? '0.0' : '1.0 - step(5.5, uWear) * step(uWear, 7.5)'}; k *= 1.0 + cloth * (${(0.16 * STYLE.detail).toFixed(2)} * weave + ${(0.10 * STYLE.detail).toFixed(2)} * fold); }` : ''} k = mix(k, 0.96, uSoft);
        outgoingLight *= mix(vec3(0.92, 1.0, 1.06) * k, vec3(k), smoothstep(0.7, 1.0, k)); }
      { ${fitted ? FITTED : DETAIL} }
      outgoingLight *= uTone;
#include <opaque_fragment>`);
  };
  m.vertexColors = fitted; m.customProgramCacheKey = () => (fitted ? 'fitted' : 'figure'); return m;
}
// The line is the same shape pushed out a little and drawn from behind.
function lineFor(light) {
  if (light.line) return light.line;
  const line = light.line = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.BackSide, ...stencil });
  line.onBeforeCompile = s => {
    s.uniforms.uWide = width; s.uniforms.uInk = light.ink;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uWide;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += normalize(normal) * uWide;')
      .replace('#include <project_vertex>', `#include <project_vertex>\n${STYLE.man ? 'gl_Position.z -= projectionMatrix[2][2] * 0.11;' : ''}`);          // a little behind him, so folds never draw a line of their own
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uInk;').replace('#include <opaque_fragment>', 'outgoingLight = uInk;\n#include <opaque_fragment>');
  };
  return line;
}
export function outline(mesh, parent, light) {
  if (!STYLE.body || !STYLE.ink) { const none = new THREE.Object3D(); none.material = lineFor(light); return none; }
  const line = lineFor(light);
  const o = mesh.isSkinnedMesh ? new THREE.SkinnedMesh(mesh.geometry, line) : new THREE.Mesh(mesh.geometry, line);
  o.renderOrder = mesh.renderOrder; if (mesh.isSkinnedMesh) { o.frustumCulled = false; parent.add(o); o.bind(mesh.skeleton, mesh.bindMatrix); } else mesh.add(o);
  return o;
}

// Hold a light to a top brightness as the eye sees it, keeping its hue.
const cap = (c, most) => { const seen = 0.3 * c.r + 0.59 * c.g + 0.11 * c.b; return seen > most ? c.multiplyScalar(most / seen) : c; };
const glow = new THREE.Color(), add = new THREE.Color(), want = new THREE.Color(), white = new THREE.Color(1, 0.76, 0.40), side = new THREE.Vector3(), toFire = new THREE.Vector3();     // firelight is eased toward white, or flat colours turn pure red
/** Call once a frame, after the lights are set. shade: 0 in the open, 1 in deep shade. metresPerPixel keeps the line even at every zoom. */
// A fire in a closed room does not reach him out of doors.
const shutOut = (l, at) => { const r = l.userData.room; return !!r && !r.open && !holds(r, at.x, at.z); };
export function lightFigure(light, { sky, sun, lamps }, at, shade, metresPerPixel, dt) {
  want.copy(sky.color).multiplyScalar(0.72).add(add.copy(sky.groundColor).multiplyScalar(0.28)).multiplyScalar(sky.intensity);
  want.add(add.copy(sun.color).multiplyScalar(sun.intensity * 0.62 * (1 - 0.8 * shade)));
  // A low red sun colours him less than it does the land, or he would glow at dusk.
  const seen = 0.3 * want.r + 0.59 * want.g + 0.11 * want.b, red = Math.min(0.75, 1.6 * Math.max(0, want.r / Math.max(1e-4, want.g) - 1.05));
  want.r += (seen - want.r) * red; want.g += (seen - want.g) * red; want.b += (seen - want.b) * red; want.multiplyScalar(1 - 0.35 * red);
  want.multiplyScalar(1.15 / Math.PI); cap(want, 1.2);
  // The lit side faces the sun or the moon, and turns to the fire as the fire outshines them. In deep shade the tones draw together.
  side.copy(sun.position).sub(sun.target.position).normalize().multiplyScalar(0.05 + 0.3 * (want.r + want.g + want.b) * (1 - 0.6 * shade));
  glow.setRGB(0, 0, 0);
  for (const l of lamps) if (l.intensity > 0 && !shutOut(l, at)) { const d = Math.max(0.9, l.position.distanceTo(at)), r = Math.min(1, d / l.distance); add.copy(l.color).lerp(white, STYLE.calm ? 0.2 : 0.4).multiplyScalar(1.2 * l.intensity * Math.pow(d, -Math.min(1.6, l.decay)) * (1 - r ** 4) ** 2); glow.add(add); side.addScaledVector(toFire.copy(l.position).sub(at).normalize(), Math.min(1, 0.6 * (add.r + add.g + add.b))); }
  cap(glow.multiplyScalar(1.5), STYLE.calm ? 0.55 : 1.1); const near = Math.min(1, 0.3 * glow.r + 0.59 * glow.g + 0.11 * glow.b);
  // By a fire the blue of the night gives way, or the two would mix to pink on him.
  const blue = Math.max(0, want.b - want.g) * Math.min(1, near * 3); want.b -= blue; want.g += blue * 0.12;
  want.add(glow); cap(want, STYLE.calm ? 1.0 : 1.25);
  const { tone, ink, from, soft } = light, k = light.fresh ? 1 : Math.min(1, dt * 6); tone.value.lerp(want, k); from.value.lerp(side.normalize(), k).normalize(); soft.value += (0.45 * shade * (1 - Math.min(1, glow.r)) - soft.value) * k; light.fresh = false;                                       // light changes glide as he moves, never jump
  ink.value.copy(INK).multiplyScalar(Math.min(1, 0.25 + 0.75 * Math.max(tone.value.r, tone.value.g, tone.value.b)));
  width.value = Math.min(0.022, Math.max(0.007 * STYLE.body, metresPerPixel * 1.25 * STYLE.body) * STYLE.ink); if (STYLE.calm) { const q = tone.value, l = 0.3 * q.r + 0.59 * q.g + 0.11 * q.b; q.lerp(add.setRGB(l, l, l), 0.12); }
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

// The same thin line for things that can be used: camp, tools, wood. Pushed out on screen, so size and scale do not matter.
const thing = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.BackSide }), thingInk = { value: INK.clone() }, screen = { value: new THREE.Vector2(0.002, 0.003) };
thing.onBeforeCompile = s => {
  s.uniforms.uInk = thingInk; s.uniforms.uPush = screen;
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aOut; uniform vec2 uPush;')
    .replace('#include <project_vertex>', '#include <project_vertex>\nvec2 side = (modelViewMatrix * vec4(aOut, 0.0)).xy; gl_Position.xy += side / max(length((modelViewMatrix * vec4(aOut, 0.0)).xyz), 1e-5) * uPush; gl_Position.z += 0.0002;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uInk;').replace('#include <opaque_fragment>', 'outgoingLight = uInk;\n#include <opaque_fragment>');
};
// Call once a frame: the line darkens with the light the character is in, and keeps its width in pixels.
export function thingLine({ ink }, w, h, px) { thingInk.value.copy(ink.value); screen.value.set(2 * px / w, 2 * px / h); }
// Corners need one shared direction, or the line would split there.
function outward(geo) {
  if (geo.attributes.aOut) return;
  const p = geo.attributes.position, n = geo.attributes.normal, sum = new Map(), key = i => `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`, out = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const k = key(i), v = sum.get(k) || sum.set(k, new THREE.Vector3()).get(k); v.x += n.getX(i); v.y += n.getY(i); v.z += n.getZ(i); }
  for (let i = 0; i < p.count; i++) sum.get(key(i)).clone().normalize().toArray(out, i * 3);
  geo.setAttribute('aOut', new THREE.BufferAttribute(out, 3));
}
// Leafy walls have no solid edge to push out, so theirs is a slightly larger dark copy, drawn just behind.
const rims = new Map(), middle = new THREE.Vector3();
function rimOf(map) {
  if (!rims.has(map)) {
    const m = new THREE.MeshBasicMaterial({ map, alphaTest: 0.4, side: THREE.DoubleSide });
    m.onBeforeCompile = s => { s.uniforms.uInk = thingInk;
      s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\ngl_Position.z += 0.0035;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uInk;').replace('#include <opaque_fragment>', 'outgoingLight = uInk;\n#include <opaque_fragment>'); };
    rims.set(map, m);
  }
  return rims.get(map);
}
export function outlineThing(group) {
  if (!STYLE.line) { group.userData.lines = []; return; }
  const leafy = [], list = [], lines = group.userData.lines = []; group.traverse(o => { if (o.isMesh && o.castShadow && !o.userData.noLine && !o.material.isMeshBasicMaterial && !o.material.transparent && !o.material.alphaTest && o.material.side !== THREE.DoubleSide) list.push(o); });
  for (const o of list) { outward(o.geometry); const l = new THREE.Mesh(o.geometry, thing); l.raycast = () => {}; o.add(l); lines.push(l); }
  group.traverse(o => { if (o.userData.rim) leafy.push(o); });
  for (const o of leafy) { o.geometry.computeBoundingBox(); o.geometry.boundingBox.getCenter(middle); const l = new THREE.Mesh(o.geometry, rimOf(o.material.map)); l.scale.setScalar(1.035); l.position.copy(middle).multiplyScalar(-0.035); l.raycast = () => {}; o.add(l); lines.push(l); }
}
