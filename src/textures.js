// Two small helper pictures painted in code: slow noise for the ground and water, and a soft puff for smoke.
import * as THREE from 'three';
import { rng } from './rng.js';

export function softNoise() {
  const s = 128, r = rng(5), data = new Uint8Array(s * s * 4);
  const layer = f => { const g = Array.from({ length: f * f }, () => r()); return (x, y) => { const u = x / s * f, v = y / s * f, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, q = a * a * (3 - 2 * a), w = b * b * (3 - 2 * b), G = (m, n) => g[(n % f) * f + (m % f)]; return (G(i, j) * (1 - q) + G(i + 1, j) * q) * (1 - w) + (G(i, j + 1) * (1 - q) + G(i + 1, j + 1) * q) * w; }; };
  for (let ch = 0; ch < 4; ch++) { const L = [4, 8, 16, 32].map(layer); for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) data[(y * s + x) * 4 + ch] = 255 * (L[0](x, y) * 0.45 + L[1](x, y) * 0.28 + L[2](x, y) * 0.17 + L[3](x, y) * 0.1); }
  const t = new THREE.DataTexture(data, s, s); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}
export function puff() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.5, 'rgba(255,255,255,.4)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
