import * as THREE from 'three';
import { STYLE } from './style.js';

// Target looks from the art style. Live light is always a blend of these, following the clock, the clouds and the moon.
// cool and warm tint the dark and the light tones. mist is how thick it lies in the low ground, shaft how strong the slanting light is.
export const LOOKS = {
  clear: { sun: 0xffe6bd, power: 8.2, sky: 0x9cbcff, bounce: 0x5a6238, ambient: 2.15, haze: 0xa9bccb, near: 99, far: 389, exposure: 1.22, saturation: 1.1, fire: 5, cool: 0xf0f6ff, warm: 0xfffaf0, contrast: 0.2, edge: 0.12, mist: 0, mistC: 0xb9c8d2, shaft: 0.03 },
  dawn: { sun: 0xffc08c, power: 5.2, sky: 0xaab4e0, bounce: 0x5c5148, ambient: 3.0, haze: 0xd8b8a8, near: 87, far: 299, exposure: 1.36, saturation: 1.0, fire: 8, cool: 0xe4ecff, warm: 0xfff3e8, contrast: 0.2, edge: 0.16, mist: 0.38, mistC: 0xc9b9c4, shaft: 0.11 },
  golden: { sun: 0xffa04c, power: 10.5, sky: 0x8c9ce0, bounce: 0x7a5232, ambient: 3.1, haze: 0xe0a070, near: 87, far: 299, exposure: 1.36, saturation: 1.12, fire: 9, cool: 0xe8e6ff, warm: 0xfff0d8, contrast: 0.18, edge: 0.18, mist: 0.0, mistC: 0xe0a070, shaft: 0.06},
  overcast: { sun: 0xe6ebf0, power: 0.9, sky: 0xd3dce4, bounce: 0x636658, ambient: 4.8, haze: 0xaab4bb, near: 81, far: 269, exposure: 1.2, saturation: 0.84, fire: 6, cool: 0xeef4fa, warm: 0xfafcff, contrast: 0.08, edge: 0.16, mist: 0.14, mistC: 0x9aa7ad, shaft: 0 },
  storm: { sun: 0xb4c4d2, power: 1.6, sky: 0xb4c4d2, bounce: 0x515a56, ambient: 5.4, haze: 0x7d8c96, near: 77, far: 219, exposure: 1.42, saturation: 0.66, fire: 13, cool: 0xe2edf6, warm: 0xf2f8fc, contrast: 0.34, edge: 0.2, mist: 0.09, mistC: 0x84939b, shaft: 0 },
  dusk: { sun: 0xff7a58, power: 2.0, sky: 0x6a86e6, bounce: 0x3c3a5c, ambient: 5.0, haze: 0x6a5f86, near: 87, far: 299, exposure: 1.3, saturation: 0.98, fire: 22, cool: 0xe0e2ff, warm: 0xfff0ea, contrast: 0.18, edge: 0.22, mist: 0.16, mistC: 0x59629c, shaft: 0 },
  dark: { sun: 0x7f93c8, power: 0.3, sky: 0x4a62a0, bounce: 0x1a2338, ambient: 4.8, haze: 0x0c1220, near: 85, far: 269, exposure: 1.35, saturation: 0.66, fire: 25, cool: 0xe0eaff, warm: 0xfff6ea, contrast: 0.14, edge: 0.28, mist: 0.1, mistC: 0x141d33, shaft: 0 },
  moon: { sun: 0xa4beff, power: 6, sky: 0x4c69b8, bounce: 0x232d4a, ambient: 4.0, haze: 0x1b2947, near: 87, far: 299, exposure: 1.35, saturation: 0.72, fire: 22, cool: 0xdce8ff, warm: 0xf4f6ff, contrast: 0.18, edge: 0.24, mist: 0.34, mistC: 0x33456e, shaft: 0 },
};

// The same hours with snow on the land. White ground gives light back, so the eye closes a little, shade turns blue, and the low sun stays warm.
const WINTER = {
  clear: { sun: 0xffdfb8, power: 5.6, sky: 0x9cc0f8, bounce: 0x92a3bd, ambient: 2.5, haze: 0xb8cbe4, exposure: 0.98, saturation: 1.04, cool: 0xe6eeff, warm: 0xfffaf2, contrast: 0.14 },
  dawn: { sun: 0xffb48c, power: 5.0, sky: 0xa0b8ee, bounce: 0x7780ac, ambient: 2.6, haze: 0xd4bcc8, exposure: 1.04, saturation: 1.08, mist: 0.14, mistC: 0xb9b6d2, shaft: 0.05 },
  golden: { sun: 0xffa866, power: 7.4, sky: 0x94b2ea, bounce: 0x7c7ba4, ambient: 2.6, haze: 0xdcb09c, exposure: 1.0, saturation: 1.02, shaft: 0.04 },
  overcast: { sun: 0xe8eef8, power: 0.9, sky: 0xc4d4ee, bounce: 0x7d8aa6, ambient: 3.7, haze: 0xb7c4d6, exposure: 0.96, saturation: 0.96, cool: 0xe8effc, warm: 0xfbfcff, contrast: 0.14, mist: 0.04, mistC: 0xaebccf },
  storm: { sun: 0xc4d2e6, power: 1.2, sky: 0xb4c8e8, bounce: 0x6f7f9c, ambient: 3.9, haze: 0xa6b5ca, exposure: 1.0, saturation: 0.92, contrast: 0.16, mist: 0.05, mistC: 0x9fb0c8 },
  dusk: { sun: 0xff8a70, power: 1.8, sky: 0x5c86ec, bounce: 0x484f8c, ambient: 3.6, haze: 0x6d72a8, exposure: 1.08, fire: 11, saturation: 1.04, mist: 0.05, mistC: 0x5c6cae },
  dark: { sky: 0x3f66ac, bounce: 0x243a5c, ambient: 2.2, exposure: 1.15, fire: 12, saturation: 0.86, mist: 0.02 },
  moon: { sky: 0x4470c4, bounce: 0x2c426c, power: 3.6, ambient: 2.2, exposure: 1.08, fire: 11, saturation: 0.88, mist: 0.06, mistC: 0x3b5186 },
};

const COLOURS = ['sun', 'sky', 'bounce', 'haze', 'cool', 'warm', 'mistC'];
// Calmer light: a blue-grey dusk instead of a violet one, a low sun that is gold and not orange, and a night that is dark, not blue.
if (STYLE.calm) {
  const set = (n, o) => Object.assign(LOOKS[n], o), k = STYLE.purple;
  set('clear', { sun: 0xfff0d6, sky: 0xb3c6e2, bounce: 0x5c5d42, haze: 0xb2bdc2 });
  set('dawn', { sun: 0xffd0a0, sky: 0xb4bed0, bounce: 0x59564a, haze: 0xcfc2b4, mistC: 0xc2bfbb });
  set('golden', { sun: 0xffc07c, power: 8.6, sky: 0xa3b0c8, bounce: 0x665a42, ambient: 2.8, haze: 0xcdb592, mistC: 0xcdb592, exposure: 1.28 });
  set('dusk', { sun: 0xf0a67e, power: 1.8, sky: 0x8297b4, bounce: 0x474a4c, haze: 0x6c7480, mistC: 0x5d6a7a, warm: 0xfff8f0, cool: 0xe8eef6, ambient: 4.4 });
  set('dark', { sky: 0x566c8c, bounce: 0x20262e }); set('moon', { sun: 0xb4c8e8, sky: 0x587098, bounce: 0x28303e, haze: 0x202c3e, mistC: 0x3a4a62 });
  // Daylight is easy to see by: the sky fills the shade under the trees, and the sun is only a little stronger. Nights and storms keep their dark.
  set('clear', { power: 9.4, ambient: 4.3, exposure: 1.42, contrast: 0.13, edge: 0.07 }); set('dawn', { ambient: 3.9, exposure: 1.42, edge: 0.12 });
  set('golden', { power: 10.4, ambient: 4.7, exposure: 1.5, contrast: 0.12, edge: 0.12 }); set('overcast', { ambient: 5.2, exposure: 1.27, edge: 0.12 });
  Object.assign(WINTER.clear, { exposure: 1.04, fire: 11 }); Object.assign(WINTER.golden, { exposure: 1.06, fire: 13 }); Object.assign(WINTER.dawn, { fire: 12 }); Object.assign(WINTER.overcast, { fire: 11 });
  WINTER.dusk.fire = 15; WINTER.dark.fire = 16; WINTER.moon.fire = 14;
  // Shade on snow is blue-grey, not bright blue.
  const dull = (c, k) => { const q = new THREE.Color(c), l = 0.3 * q.r + 0.59 * q.g + 0.11 * q.b; return q.lerp(new THREE.Color(l, l, l), k).getHex(); };
  for (const n in WINTER) for (const c of ['sky', 'bounce', 'haze', 'sun']) if (WINTER[n][c]) WINTER[n][c] = dull(WINTER[n][c], c === 'sun' ? 0.12 : 0.42);
  for (const n in LOOKS) { LOOKS[n].fire *= 1.25; LOOKS[n].saturation *= STYLE.sat; LOOKS[n].exposure *= STYLE.light; LOOKS[n].contrast += STYLE.contrast; }
}
// white: how much snow lies, from 0 to 1.
export function look(name, white = 0) {
  const q = { ...LOOKS[name] }; for (const c of COLOURS) q[c] = new THREE.Color(q[c]); if (!white) return q;
  const w = { ...LOOKS[name], ...WINTER[name] }; for (const c of COLOURS) w[c] = new THREE.Color(w[c]); return blend(q, w, white);
}
// Move look a towards look b by k, from 0 to 1.
export function blend(a, b, k) { for (const n in a) if (COLOURS.includes(n)) a[n].lerp(b[n], k); else a[n] += (b[n] - a[n]) * k; return a; }
