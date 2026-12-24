// Small helper pictures painted in code: slow noise for the ground and water, a soft puff, and a torn wisp for smoke.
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
// Smoke: thin strands lying over each other, faded out well before the edge.
export function wisp() {
  const s = 128, c = document.createElement('canvas'), n = softNoise().image.data; c.width = c.height = s;
  const x = c.getContext('2d'), im = x.createImageData(s, s), at = (u, v, k) => n[(((v | 0) & 127) * 128 + ((u | 0) & 127)) * 4 + k] / 255;
  for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) {
    const u = i / 64 - 1, v = j / 64 - 1, bend = (at(i * 0.5, j * 0.5, 0) - 0.5) * 1.6, d = Math.hypot((u + bend * 0.5) * 1.35, v + bend * 0.3), strand = 1 - Math.abs(2 * at(i * 1.1 + bend * 40, j * 0.45, 1) - 1) * 2.6;
    const edge = Math.max(0, 1 - Math.hypot(u, v)), a = Math.max(0, 1 - d) ** 1.3 * (0.28 + 0.72 * Math.max(0, strand)) * Math.min(1, edge * 4), o = (j * s + i) * 4;
    im.data[o] = im.data[o + 1] = im.data[o + 2] = 255; im.data[o + 3] = 255 * a;
  }
  x.putImageData(im, 0, 0); return new THREE.CanvasTexture(c);
}
