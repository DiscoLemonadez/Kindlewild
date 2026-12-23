import * as THREE from 'three';

// Target looks from the art style. Live light is always a blend of these, following the clock, the clouds and the moon.
export const LOOKS = {
  clear: { sun: 0xffe9c8, power: 4.6, sky: 0xbcd4ff, bounce: 0x58603a, ambient: 2.5, haze: 0xa9bccb, near: 99, far: 389, exposure: 1.1, saturation: 1.12, fire: 5 },
  golden: { sun: 0xff9a4a, power: 6.5, sky: 0xb5a8cc, bounce: 0x7a5638, ambient: 3.3, haze: 0xe0a070, near: 87, far: 299, exposure: 1.2, saturation: 1.18, fire: 12 },
  overcast: { sun: 0xdfe6ee, power: 0.7, sky: 0xcfd8e2, bounce: 0x5a5d50, ambient: 3.6, haze: 0xaab4bb, near: 81, far: 269, exposure: 0.95, saturation: 0.86, fire: 9 },
  storm: { sun: 0x9fb0c4, power: 0.6, sky: 0x8b9db4, bounce: 0x3d423c, ambient: 4.0, haze: 0x56636f, near: 77, far: 219, exposure: 0.9, saturation: 0.7, fire: 22 },
  dusk: { sun: 0xff7a5c, power: 1.9, sky: 0x8290d0, bounce: 0x4d3f58, ambient: 5.0, haze: 0x6a5f86, near: 87, far: 299, exposure: 1.0, saturation: 0.98, fire: 22 },
  dark: { sun: 0x7f93c8, power: 0.3, sky: 0x46598e, bounce: 0x1c2233, ambient: 2.9, haze: 0x0c1220, near: 85, far: 269, exposure: 0.9, saturation: 0.6, fire: 24 },
  moon: { sun: 0xa9c0ff, power: 4.2, sky: 0x5670b4, bounce: 0x26304a, ambient: 4.0, haze: 0x1b2947, near: 87, far: 299, exposure: 1.05, saturation: 0.7, fire: 24 },
};

const COLOURS = ['sun', 'sky', 'bounce', 'haze'];
export function look(name) { const q = { ...LOOKS[name] }; for (const c of COLOURS) q[c] = new THREE.Color(q[c]); return q; }
// Move look a towards look b by k, from 0 to 1.
export function blend(a, b, k) { for (const n in a) if (COLOURS.includes(n)) a[n].lerp(b[n], k); else a[n] += (b[n] - a[n]) * k; return a; }
