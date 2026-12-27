// Draws a shelter that is smoldering or burning: smoke from the spot that caught, then flames that spread along it.
import * as THREE from 'three';
import { FLAME } from './props.js';
import { BURNS } from './blaze.js';
import { bedSpot, isRoof } from './shelter.js';
import { LODGES } from './lodges.js';
import { TALL } from './rooms.js';
import { clamp, lerp } from './rng.js';

// How high a roof is at this spot: the same low gable that roomart.js builds, its ridge along the longer side.
const gable = (t, x, z) => { const S = Math.min(t.w, t.d) / 2; return t.base + TALL + (0.24 + S * 0.42) * Math.max(0, 1 - Math.abs(t.d > t.w ? x - t.x : z - t.z) / S); };
const card = new THREE.PlaneGeometry(1, 1), MOST = 7;
function flamesOf(view) {
  if (view.blaze) return view.blaze;
  return (view.blaze = Array.from({ length: MOST }, (_, i) => {
    const m = new THREE.Mesh(card, new THREE.ShaderMaterial({ ...FLAME, uniforms: { uT: { value: 0 }, uH: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
    m.renderOrder = 6; m.visible = false; m.userData.at = i * 1.37; view.scene.add(m); return m;
  }));
}
// k: how many of the view's two fire lights are taken already. Returns how many are now.
export function drawBlaze(view, dt, k) {
  const g = view.g, all = g.things.filter(t => t.smolder > 0 && BURNS[t.type]); let used = 0;
  if (!all.length && !view.blaze) return k;
  const cards = flamesOf(view), time = performance.now() / 1000, wind = g.env.weather;
  for (const t of all) {
    const K = t.type === 'lodge' && LODGES[t.kind], big = t.type === 'roof' || t.type === 'slab' || !!K, mid = isRoof(t) ? bedSpot(t) : t, top = K ? g.world.height(t.x, t.z) + K.high : t.up ? t.up : big ? t.base + 1.7 : null, W = K ? K.size[0] / 4 * 0.7 : big ? t.w * 0.42 : 1.15, D = K ? W : big ? t.d * 0.4 : 0.55, size = t.blaze ? 1 : clamp((t.smolder - 0.35) / 0.65, 0, 1) * 0.35, n = t.blaze ? MOST : 1, from = t.from || t;
    const dx = from.x - mid.x, dz = from.z - mid.z, d = Math.hypot(dx, dz) || 1, reach = Math.min(d, big ? Math.min(W, D) : 0.8), hot = { x: mid.x + dx / d * reach, z: mid.z + dz / d * reach };      // the side that faces the fire caught first
    for (let i = 0; i < n && used < MOST; i++) {
      const m = cards[used++], along = i ? (i / (n - 1) - 0.5) * 2 * W : 0, side = i ? Math.sin(i * 2.4) * D : 0, x = !i ? hot.x : big ? mid.x + along : mid.x + Math.sin(t.rot) * along + Math.cos(t.rot) * side, z = !i ? hot.z : big ? mid.z + side : mid.z + Math.cos(t.rot) * along - Math.sin(t.rot) * side;
      const tall = (t.blaze ? 1.5 + 0.5 * Math.sin(i * 3.1) : 0.6) * (0.4 + 0.6 * size) * (0.92 + 0.08 * Math.sin(time * 5 + i)); m.visible = size > 0.02;
      m.material.uniforms.uT.value = time + m.userData.at; m.material.uniforms.uH.value = 1; m.scale.set(tall * 0.8, tall, 1); m.rotation.set(0, view.yaw, 0);
      m.position.set(x + view.back.x * (big ? 0.5 : 0.25), (K ? g.world.height(t.x, t.z) + K.high * (K.half ? 0.35 : 1) * Math.sqrt(Math.max(0.1, 1 - (Math.hypot(x - t.x, z - t.z) / (K.size[0] / 4)) ** 2)) : t.up ? t.up + 0.1 : big ? gable(t, x, z) : g.world.height(x, z) + (t.blaze ? 0.35 : 0.5)) + tall * 0.42, z + view.back.z * (big ? 0.5 : 0.25));
    }
    if (t.blaze && k < 2) { const L = view.fires[k++]; L.position.set(mid.x, t.y + 2, mid.z); L.intensity = lerp(L.intensity, view.look.fire * 2.6 * (0.9 + 0.1 * Math.sin(time * 9)), 1 - Math.exp(-dt * 3)); L.distance = 26; }
    if (Math.random() < dt * (t.blaze ? 14 : 3 + 6 * t.smolder)) {
      const s = view.smoke.find(q => q.life <= 0);
      if (s) { const j = () => (Math.random() - 0.5) * (t.blaze ? 1.4 * W : 0.4); s.life = s.max = 3 + Math.random() * 1.6; s.s.visible = true; s.s.position.set((t.blaze ? mid.x : hot.x) + j(), (big ? top + 0.4 : t.y + (t.blaze ? 1.6 : 0.8)), (t.blaze ? mid.z : hot.z) + j()); s.thick = t.blaze ? 0.6 : 0.3 + 0.25 * t.smolder; s.v = [Math.sin(wind.from) * wind.wind * 0.1, Math.cos(wind.from) * wind.wind * 0.1]; s.ph = Math.random() * 6; }
    }
  }
  for (let i = used; i < MOST; i++) cards[i].visible = false;
  return k;
}
