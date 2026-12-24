// What he leaves on the land: ground worn by his feet, chips where he cut wood, ash where a fire burned, and ground raked bare for a camp.
// Kept in small squares, only where something happened, and saved with the run. Unused places slowly heal.
import * as THREE from 'three';
import { clamp } from './rng.js';

export const SQUARE = 0.5;
const N = 256, WEAR = 0, CHIPS = 1, ASH = 2, RAKED = 3, MOST = 9000;
const key = (i, j) => i + ',' + j;

export class Marks {
  constructor(saved) { this.at = new Map(Object.entries(saved || {})); this.fresh = []; this.all = true; }
  add(kind, x, z, r, amount) {
    const m = Math.ceil(r / SQUARE), ci = Math.floor(x / SQUARE), cj = Math.floor(z / SQUARE);
    for (let j = -m; j <= m; j++) for (let i = -m; i <= m; i++) {
      const d = Math.hypot((ci + i + 0.5) * SQUARE - x, (cj + j + 0.5) * SQUARE - z), k = clamp(1.3 - d / (r + 0.01), 0, 1); if (!k) continue;
      const id = key(ci + i, cj + j); let v = this.at.get(id);
      if (!v) { if (kind === WEAR && this.at.size >= MOST && !this.thin()) continue; this.at.set(id, v = [0, 0, 0, 0]); }
      v[kind] = Math.min(255, (v[kind] || 0) + amount * k * 255); this.fresh.push([ci + i, cj + j, v]);
    }
  }
  // Full up: ground he crossed only once or twice springs back first. False if everything left is worth keeping.
  thin() { if (this.kept) return false; for (const [k, v] of this.at) if (v[0] < 26 && !v[1] && !v[2] && !v[3]) this.at.delete(k); this.all = true; this.kept = this.at.size > MOST * 0.95; return !this.kept; }
  tread(x, z, metres) { this.add(WEAR, x, z, 0.42, metres * 0.075); }
  chips(x, z, amount, r = 0.9) { this.add(CHIPS, x, z, r, amount); }
  ash(x, z, amount) { this.add(ASH, x, z, 0.75, amount); }
  rake(x, z, r) { this.add(RAKED, x, z, r, 1); }
  wear(x, z) { const v = this.at.get(key(Math.floor(x / SQUARE), Math.floor(z / SQUARE))); return v ? Math.max(v[0], v[2], v[3] || 0) / 255 : 0; }
  // Once a day the land takes a little back, but not where he raked: he keeps that bare.
  heal() { for (const [k, v] of this.at) { v[0] *= 0.94; v[1] *= 0.97; v[2] *= 0.96; if (Math.max(...v) < 6) this.at.delete(k); } this.all = true; this.kept = false; }
  save() { const o = {}; for (const [k, v] of this.at) if (Math.max(...v) >= 4) o[k] = v.map(Math.round); return o; }
}

// The same squares as a picture the ground is drawn with. It repeats every 128 metres.
export class MarkMap {
  constructor() {
    this.data = new Uint8Array(N * N * 4); this.tex = new THREE.DataTexture(this.data, N, N); this.tex.wrapS = this.tex.wrapT = THREE.RepeatWrapping; this.tex.magFilter = this.tex.minFilter = THREE.LinearFilter; this.scale = 1 / (N * SQUARE);
  }
  put(i, j, v) { this.data.set(v, ((j & (N - 1)) * N + (i & (N - 1))) * 4); }
  update(marks, x, z) {
    const ci = Math.round(x / SQUARE), cj = Math.round(z / SQUARE);
    if (marks !== this.of || marks.all || Math.hypot(ci - this.i, cj - this.j) > 24) {
      this.of = marks; marks.all = false; this.i = ci; this.j = cj; this.data.fill(0); const half = N / 2 - 26;
      for (const [k, v] of marks.at) { const [i, j] = k.split(',').map(Number); if (Math.abs(i - ci) < half + 24 && Math.abs(j - cj) < half + 24) this.put(i, j, v); }
      marks.fresh.length = 0; this.tex.needsUpdate = true;
    } else if (marks.fresh.length) { for (const [i, j, v] of marks.fresh) if (Math.abs(i - ci) < 120 && Math.abs(j - cj) < 120) this.put(i, j, v); marks.fresh.length = 0; this.tex.needsUpdate = true; }
  }
}
