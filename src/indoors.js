// Firelight stays inside the walls it burns in. three.js gives a small light no walls to stop at, and a shadow picture for every fire would be slow.
// The room is handed over inside the light's `decay`, which is always 1 here: a number above 16 holds the size of the room and where in it the fire stands.
import { ShaderChunk } from 'three';

const old = ShaderChunk.lights_pars_begin, line = 'light.color *= getDistanceAttenuation( lightDistance, pointLight.distance, pointLight.decay );', LEAK = 0.05;
if (old.includes(line)) ShaderChunk.lights_pars_begin = old.replace(line, `
  float shut = 1.0; if (pointLight.decay > 15.0) {
    float n = floor(pointLight.decay - 16.0 + 0.5), w = mod(n, 8.0) + 1.0; n = floor(n / 8.0); float d = mod(n, 8.0) + 1.0; n = floor(n / 8.0); float ox = mod(n, 128.0) * 0.1; n = floor(n / 128.0); float oz = mod(n, 128.0) * 0.1; n = floor(n / 128.0);
    float shape = floor(n / 2.0); n = mod(n, 2.0); vec3 q = - lVector * mat3(viewMatrix); vec2 e = max(vec2(- ox, - oz) - q.xz, q.xz - vec2(w - ox, d - oz));
    if (shape > 0.5) {          // a dome, or a low mound: the light stands 1.1 above the floor
      vec2 c = q.xz - vec2(w, d) * 0.5 + vec2(ox, oz); float y = clamp(q.y + 1.1, 0.0, 2.2); n = 0.0;
      e = shape < 1.5 ? vec2((pow(pow(length(c) / 1.86, 2.3) + pow(y / 2.05, 2.3), 0.435) - 1.0) * 1.86) : vec2(pow(pow(abs(c.x), 4.0) + pow(abs(c.y), 4.0), 0.25) - mix(2.05, 0.42, pow(min(1.0, y / 1.72), 1.28)));
    }
    shut = mix(1.0, ${LEAK.toFixed(2)}, max(smoothstep(0.02, 0.10, max(e.x, e.y)), n * smoothstep(0.0, 0.25, q.y)));
  }
  light.color *= shut * getDistanceAttenuation( lightDistance, pointLight.distance, min(pointLight.decay, 1.0) );`);
else console.warn('Lights indoors did not match this version of three.js');

/** Shuts a light in a room, or lets it out again (room null). roofed: nothing gets out at the top. */
export function shutIn(light, room, roofed) {
  if (room && room.lodge) light.position.y = Math.min(light.position.y, room.lodge.y + 1.1);
  if (room && room.open) room = null;
  light.userData.room = room || null;
  if (!room || room.w > 8 || room.d > 8) { light.decay = 1; return; }
  const at = (v, from) => Math.max(0, Math.min(127, Math.round((v - from) * 10)));
  light.decay = 16 + (Math.ceil(room.w) - 1) + 8 * ((Math.ceil(room.d) - 1) + 8 * (at(light.position.x, room.x - Math.ceil(room.w) / 2) + 128 * (at(light.position.z, room.z - Math.ceil(room.d) / 2) + 128 * ((roofed ? 1 : 0) + 2 * (room.lodge ? (room.round ? 1 : 2) : 0)))));
}
