// Soft shadow edges that hold still.
// three.js turns its shadow samples by a different angle at every screen pixel, which looks like crawling grain
// whenever the view moves. This uses one fixed ring of sixteen samples, so edges are smooth and stay put.
import { ShaderChunk } from 'three';

const spots = Array.from({ length: 16 }, (_, i) => { const r = Math.sqrt((i + 0.5) / 16), a = i * 2.399963; return [Math.cos(a) * r, Math.sin(a) * r]; });
const taps = spots.map(([x, y]) => `texture( shadowMap, vec3( shadowCoord.xy + vec2( ${x.toFixed(4)}, ${y.toFixed(4)} ) * radius, shadowCoord.z ) )`).join(' + ');
const old = ShaderChunk.shadowmap_pars_fragment, from = old.indexOf('float phi = interleavedGradientNoise'), to = old.indexOf(') * 0.2;', from);
if (from > 0 && to > 0) ShaderChunk.shadowmap_pars_fragment = old.slice(0, from) + `shadow = ( ${taps} ) / 16.0;` + old.slice(to + ') * 0.2;'.length);
else console.warn('Shadow smoothing did not match this version of three.js');
