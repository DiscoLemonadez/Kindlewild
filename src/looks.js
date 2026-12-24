import * as THREE from 'three';

// Target looks from the art style. Live light is always a blend of these, following the clock, the clouds and the moon.
// cool and warm tint the dark and the light tones. mist is how thick it lies in the low ground, shaft how strong the slanting light is.
export const LOOKS = {
  clear: { sun: 0xffe6bd, power: 6.4, sky: 0xa9c6ff, bounce: 0x5a6238, ambient: 2.7, haze: 0xa9bccb, near: 99, far: 389, exposure: 1.22, saturation: 1.1, fire: 5, cool: 0xf0f6ff, warm: 0xfffaf0, contrast: 0.12, edge: 0.12, mist: 0, mistC: 0xb9c8d2, shaft: 0 },
  dawn: { sun: 0xffc08c, power: 5.2, sky: 0xaab4e0, bounce: 0x5c5148, ambient: 3.0, haze: 0xd8b8a8, near: 87, far: 299, exposure: 1.36, saturation: 1.0, fire: 8, cool: 0xe4ecff, warm: 0xfff3e8, contrast: 0.2, edge: 0.16, mist: 0.38, mistC: 0xc9b9c4, shaft: 0.11 },
  golden: { sun: 0xffa04c, power: 10.5, sky: 0x8c9ce0, bounce: 0x7a5232, ambient: 3.1, haze: 0xe0a070, near: 87, far: 299, exposure: 1.36, saturation: 1.12, fire: 9, cool: 0xe8e6ff, warm: 0xfff0d8, contrast: 0.18, edge: 0.18, mist: 0.0, mistC: 0xe0a070, shaft: 0.06},
  overcast: { sun: 0xe6ebf0, power: 0.9, sky: 0xd3dce4, bounce: 0x636658, ambient: 4.8, haze: 0xaab4bb, near: 81, far: 269, exposure: 1.2, saturation: 0.84, fire: 6, cool: 0xeef4fa, warm: 0xfafcff, contrast: 0.08, edge: 0.16, mist: 0.14, mistC: 0x9aa7ad, shaft: 0 },
  storm: { sun: 0xb4c4d2, power: 1.6, sky: 0xb4c4d2, bounce: 0x515a56, ambient: 5.4, haze: 0x7d8c96, near: 77, far: 219, exposure: 1.42, saturation: 0.66, fire: 13, cool: 0xe2edf6, warm: 0xf2f8fc, contrast: 0.34, edge: 0.2, mist: 0.09, mistC: 0x84939b, shaft: 0 },
  dusk: { sun: 0xff7a58, power: 2.0, sky: 0x6a86e6, bounce: 0x3c3a5c, ambient: 5.0, haze: 0x6a5f86, near: 87, far: 299, exposure: 1.3, saturation: 0.98, fire: 15, cool: 0xe0e2ff, warm: 0xfff0ea, contrast: 0.18, edge: 0.22, mist: 0.16, mistC: 0x59629c, shaft: 0 },
  dark: { sun: 0x7f93c8, power: 0.3, sky: 0x4a62a0, bounce: 0x1a2338, ambient: 5.2, haze: 0x0c1220, near: 85, far: 269, exposure: 1.35, saturation: 0.66, fire: 17, cool: 0xe0eaff, warm: 0xfff6ea, contrast: 0.08, edge: 0.28, mist: 0.1, mistC: 0x141d33, shaft: 0 },
  moon: { sun: 0xa4beff, power: 6, sky: 0x4c69b8, bounce: 0x232d4a, ambient: 4.0, haze: 0x1b2947, near: 87, far: 299, exposure: 1.35, saturation: 0.72, fire: 15, cool: 0xdce8ff, warm: 0xf4f6ff, contrast: 0.12, edge: 0.24, mist: 0.34, mistC: 0x33456e, shaft: 0 },
};

const COLOURS = ['sun', 'sky', 'bounce', 'haze', 'cool', 'warm', 'mistC'];
export function look(name) { const q = { ...LOOKS[name] }; for (const c of COLOURS) q[c] = new THREE.Color(q[c]); return q; }
// Move look a towards look b by k, from 0 to 1.
export function blend(a, b, k) { for (const n in a) if (COLOURS.includes(n)) a[n].lerp(b[n], k); else a[n] += (b[n] - a[n]) * k; return a; }
