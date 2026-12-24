// Firelight stays inside the walls it burns in. three.js gives a small light no walls to stop at, and a shadow picture for every fire would be slow.
// The room is handed over inside the light's `decay`, which is always 1 here: a number above 16 holds the size of the room and where in it the fire stands.
import { ShaderChunk } from 'three';

const old = ShaderChunk.lights_pars_begin, line = 'light.color *= getDistanceAttenuation( lightDistance, pointLight.distance, pointLight.decay );', LEAK = 0.05;
if (old.includes(line)) ShaderChunk.lights_pars_begin = old.replace(line, `
  float shut = 1.0; if (pointLight.decay > 15.0) {
    float n = floor(pointLight.decay - 16.0 + 0.5), w = mod(n, 8.0) + 1.0; n = floor(n / 8.0); float d = mod(n, 8.0) + 1.0; n = floor(n / 8.0); float ox = mod(n, 128.0) * 0.1; n = floor(n / 128.0); float oz = mod(n, 128.0) * 0.1; n = floor(n / 128.0);
    vec3 q = - lVector * mat3(viewMatrix); vec2 e = max(vec2(- ox, - oz) - q.xz, q.xz - vec2(w - ox, d - oz));
    shut = mix(1.0, ${LEAK.toFixed(2)}, max(smoothstep(0.02, 0.10, max(e.x, e.y)), n * smoothstep(0.0, 0.25, q.y)));
  }
  light.color *= shut * getDistanceAttenuation( lightDistance, pointLight.distance, min(pointLight.decay, 1.0) );`);
else console.warn('Lights indoors did not match this version of three.js');

/** Shuts a light in a room, or lets it out again (room null). roofed: nothing gets out at the top. */
export function shutIn(light, room, roofed) {
  light.userData.room = room || null;
  if (!room || room.w > 8 || room.d > 8) { light.decay = 1; return; }
  const at = (v, from) => Math.max(0, Math.min(127, Math.round((v - from) * 10)));
  light.decay = 16 + (room.w - 1) + 8 * ((room.d - 1) + 8 * (at(light.position.x, room.x0) + 128 * (at(light.position.z, room.z0) + 128 * (roofed ? 1 : 0))));
}
