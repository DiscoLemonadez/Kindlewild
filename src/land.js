// Draws wild land: the forest floor, the creek's surface, and the shape of one square of each. The rules are in wild.js.
// The two materials come from the art set (light-v3).
import * as THREE from 'three';
import { shared } from './models.js';
import { smooth } from './rng.js';

const snow = { value: 0 };             // 0 bare, 1 deep winter
const NOISE = `
float aH(vec2 p){p=mod(p,289.);p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float aN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(aH(i),aH(i+vec2(1,0)),f.x),mix(aH(i+vec2(0,1)),aH(i+1.),f.x),f.y);}
float aF(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*aN(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=.5;}return s;}`;


/** Forest floor. tex: {moss, duff, dirt, gravel, mossN, duffN, gravelN}, all repeating.
 *  The mix comes from the ground itself: needles in the shade of trees, moss and pale lichen in the open, mud and stones by the water. */
export function makeGround(tex, { metres = 3.2 } = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1 }), u = { tMoss: { value: tex.moss }, tDuff: { value: tex.duff }, tDirt: { value: tex.dirt }, tGrav: { value: tex.gravel }, nMoss: { value: tex.mossN }, nDuff: { value: tex.duffN }, nGrav: { value: tex.gravelN }, uTile: { value: 1 / metres }, uLeaf: { value: 1 } };
  m.userData.u = u; m.customProgramCacheKey = () => 'alone-ground';
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u, { uSnow: snow, uWet: shared.uWet });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aMix;varying vec4 vMix;varying vec3 vG;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMix=aMix;vG=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec4 vMix;varying vec3 vG;uniform sampler2D tMoss,tDuff,tDirt,tGrav,nMoss,nDuff,nGrav;uniform float uTile,uLeaf,uSnow,uWet;${NOISE}
vec3 gN;float gR,gS;
float leaf(vec2 p,float size,float amount,out float tone){vec2 c=floor(p/size),f=fract(p/size)-.5;tone=aH(c+3.7);float a=tone*6.28;f-=(vec2(aH(c+1.3),aH(c+8.1))-.5)*.5;f=mat2(cos(a),-sin(a),sin(a),cos(a))*f;return step(aH(c+5.9),amount)*(1.-smoothstep(.10,.16,length(f*vec2(1.,1.9))));}`)
    .replace('#include <map_fragment>', `
{vec2 p=vG.xz,q=p*uTile,q2=mat2(.8,-.6,.6,.8)*p*uTile*.63+.37;                 // two scales, so tiling never shows
float n1=aF(p*.42),n2=aF(p*1.5+4.),n3=aF(p*5.+9.);float shade=vMix.x,grav=vMix.y,trail=vMix.z,water=vG.y+(n3-.45)*.10;
vec3 moss=mix(texture2D(tMoss,q).rgb,texture2D(tMoss,q2).rgb,.5),duff=mix(texture2D(tDuff,q).rgb,texture2D(tDuff,q2).rgb,.5),dirt=texture2D(tDirt,q2).rgb,gv=mix(texture2D(tGrav,q*1.25).rgb,texture2D(tGrav,q2*3.1).rgb,smoothstep(.42,.58,n2))*(.75+.5*n1);
moss*=mix(vec3(.50,.58,.50),vec3(1.55,1.32,.75),smoothstep(.32,.66,n2*.7+n3*.3));                 // dark cushions to sunny yellow-green
float wDuff=smoothstep(.40,.56,shade*.62+(n1-.5)*1.35+(n3-.5)*.7+.40);
vec3 c=mix(moss,duff*1.12,wDuff);
c=mix(c,duff*vec3(1.35,1.0,.72),.75*smoothstep(.56,.66,n2+(n3-.5)*.25)*(1.-wDuff));   // dead grass and old needles
c=mix(c,mix(vec3(.13,.15,.095),vec3(.27,.29,.20),n3),.45*smoothstep(.60,.76,aF(p*.95+21.)+(n3-.5)*.3)*(1.-shade)*(1.-.6*trail)); // reindeer lichen
float tone,l=leaf(p,.085,uLeaf*(.05+.22*smoothstep(.45,.7,n1)),tone);c=mix(c,mix(vec3(.50,.27,.035),vec3(.24,.085,.03),step(.55,tone)),l*.85);
c=mix(c,mix(dirt*.85,duff,.35),smoothstep(.28,.62,trail+(n3-.5)*.5));
float mud=(1.-smoothstep(.10,.34,water))*(1.-grav);c=mix(c,dirt*.62,mud);
float wG=smoothstep(.36,.62,grav+(n3-.5)*.75);c=mix(c,gv,wG);
float wet=max(1.-smoothstep(.015,.17,water),uWet*.75);c*=mix(1.,.45,wet);c=mix(c,c*vec3(.80,.95,.66),(1.-smoothstep(-.3,.0,vG.y))*.7);
c*=mix(1.,.52,shade)*(.80+.40*n1);                                             // soft darkness gathered under crowns
gN=normalize(mix(mix(texture2D(nMoss,q).xyz,texture2D(nDuff,q).xyz,wDuff),mix(texture2D(nGrav,q*1.25).xyz,vec3(.5,.5,1.),.45),wG)*2.-1.);
gS=smoothstep(.30,.55,uSnow*1.25-shade*.42+(n2-.5)*.7)*smoothstep(.02,.12,water)*step(.001,uSnow);c=mix(c,mix(vec3(.70,.77,.88),vec3(.90,.92,.95),n2),gS);gN=normalize(mix(gN,vec3(0.,0.,1.),gS*.8));
gR=mix(1.,.38,wet*(1.-gS));diffuseColor.rgb=c;}`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gR;')
    .replace('#include <normal_fragment_maps>', '{vec3 w=normalize((vec4(normal,0.)*viewMatrix).xyz);w=normalize(w+vec3(gN.x,0.,-gN.y)*.9);normal=normalize((viewMatrix*vec4(w,0.)).xyz);}');
  };
  return m;
}

/** Creek water for land.js waterMesh. The colour, the soft shore, the foam and the ice all follow the real depth, so there is no drawn edge.
 *  uIce 0..1 freezes it from the shallows inward.
 *  uSky is the colour reflected at a glancing angle: use the current look's sky colour times its ambient / 3. */
export function makeWater({shallow = '#6b6a45', deep = '#0b2220', sky = '#9fb8d8', flow = .55} = {}) {
  const u = {uTime: shared.uTime, uFlow: {value: flow}, uIce: {value: 0}, uShallow: {value: new THREE.Color(shallow)}, uDeep: {value: new THREE.Color(deep)}, uSky: {value: new THREE.Color(sky)}};
  const m = new THREE.MeshStandardMaterial({roughness: .14, metalness: 0, transparent: true, depthWrite: false});
  m.defines = {USE_UV: ''}; m.userData.u = u; m.customProgramCacheKey = () => 'alone-water3';
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aW;varying vec3 vW;varying vec2 vR;varying vec3 vWP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR=uv;vW=aW;vWP=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vW;varying vec2 vR;varying vec3 vWP;uniform float uTime,uFlow,uIce;uniform vec3 uShallow,uDeep,uSky;${NOISE}
float aDepth,aFoam,aIce,aRun;
float aWave(vec2 p){float t=uTime*uFlow;return aF(p*vec2(1.0,1.9)-vec2(t*1.1,0.))*.65+aF(p*vec2(2.6,4.2)-vec2(t*1.9,t*.15))*.35;}`)
    .replace('#include <color_fragment>', `
float w=aF(vWP.xz*1.7+3.),d=vW.x+(w-.5)*.09;aDepth=smoothstep(.03,.52,d);aRun=vW.z*smoothstep(.0,.10,d);                 // aRun: shallow fast water, calm in the pools
float t=uTime*uFlow;float fl=aF(vec2(vR.x*1.7-t*1.7,vR.y*4.2)),f2=aF(vec2(vR.x*5.-t*3.2,vR.y*9.));
aFoam=smoothstep(.62,.90,fl*.62+f2*.38+.18*vW.y+.02*aRun)*clamp(aRun*.55+vW.y,0.,1.)*smoothstep(.0,.05,d);
float still=(1.-aDepth);aIce=smoothstep(1.-uIce*1.15,1.-uIce*1.15+.12,still*.8+(w-.5)*.6+.12*(1.-aRun))*step(.001,uIce);
vec3 wc=mix(uShallow,uDeep,aDepth);wc=mix(wc,vec3(.60,.66,.65),aFoam*.85);
vec3 ic=mix(vec3(.30,.42,.48),vec3(.80,.85,.92),smoothstep(.35,.62,aF(vWP.xz*.9+5.)));wc=mix(wc,ic,aIce);
diffuseColor.rgb=wc;diffuseColor.a=smoothstep(-.01,.05,d)*max(max(mix(.22,.93,aDepth),aFoam),aIce);`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(roughness,.55,max(aFoam,aIce));')
    .replace('#include <normal_fragment_maps>', `
{vec2 e=vec2(.05,0.);vec2 q=vWP.xz;vec2 dir=normalize(vec2(dFdx(vR.x)*dFdy(q.y)-dFdy(vR.x)*dFdx(q.y),-(dFdx(vR.x)*dFdy(q.x)-dFdy(vR.x)*dFdx(q.x)))+1e-6);
float h0=aWave(vR);float a=(aWave(vR+e.xy)-h0)/e.x,b=(aWave(vR+e.yx)-h0)/e.x;float k=mix(.045,.17,aRun)*(1.-aIce*.85);
vec2 g=(a*dir+b*vec2(-dir.y,dir.x))*k;normal=normalize((viewMatrix*vec4(normalize(vec3(-g.x,1.,-g.y)),0.)).xyz);}`)
    .replace('#include <opaque_fragment>', `
{float fr=.03+.97*pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),4.);outgoingLight+=uSky*fr*1.15*(1.-aFoam)*(1.-.7*aIce);}
#include <opaque_fragment>`);
  };
  return m;
}

// Ground and water for the square starting at x0, z0. fine is the spacing beside a creek; elsewhere the ground is laid twice as wide.
// Points along the border that the wider spacing lacks sit halfway between their neighbours, so squares always meet without a crack.
export function landGeometry(world, x0, z0, size) {
  const wild = world.wild, shade = wild.shadeMap(x0, z0, x0 + size, z0 + size);
  let near = 99;
  for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) near = Math.min(near, wild.at(x0 + i * size / 8, z0 + j * size / 8).e);
  const creek = near < 6, n = creek ? 128 : 64, s = size / n, row = n + 3, H = new Float32Array(row * row), C = new Array(row * row);
  for (let j = 0; j < row; j++) for (let i = 0; i < row; i++) { const x = x0 + (i - 1) * s, z = z0 + (j - 1) * s, c = C[j * row + i] = wild.at(x, z); H[j * row + i] = wild.height(x, z, c); }
  const T = (n + 1) ** 2, pos = new Float32Array(T * 3), nor = new Float32Array(T * 3), mix = new Float32Array(T * 4), idx = new Uint32Array(n * n * 6);
  let f = 0;
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const k = j * (n + 1) + i, q = (j + 1) * row + i + 1, x = x0 + i * s, z = z0 + j * s;
    let y = H[q];
    if (creek) { if ((j === 0 || j === n) && i % 2) y = (H[q - 1] + H[q + 1]) / 2; else if ((i === 0 || i === n) && j % 2) y = (H[q - row] + H[q + row]) / 2; }
    const nx = H[q - 1] - H[q + 1], nz = H[q - row] - H[q + row], l = Math.hypot(nx, 2 * s, nz);
    pos.set([x, y, z], k * 3); nor.set([nx / l, 2 * s / l, nz / l], k * 3); mix.set([shade(x, z), C[q].gravel, world.trail(x, z), C[q].cut], k * 4);
    if (i < n && j < n) { idx.set([k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2], f); f += 6; }
  }
  const ground = new THREE.BufferGeometry();
  ground.setAttribute('position', new THREE.BufferAttribute(pos, 3)); ground.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); ground.setAttribute('aMix', new THREE.BufferAttribute(mix, 4)); ground.setIndex(new THREE.BufferAttribute(idx, 1));
  if (!creek) return { ground, water: null };

  // Water covers the cells that dip below it. Boulders standing in it leave foam downstream.
  const rocks = [];
  for (const o of world.near(x0 + size / 2, z0 + size / 2, size * 0.8)) if (o.kind === 'rock' && Math.abs(wild.at(o.x, o.z).e) < 2) { const c = world.creekAt(o.x, o.z); rocks.push({ o: c.o, s: c.s, r: [0.8, 0.9, 0.7, 0.95][o.variant] * o.scale }); }
  const P = [], U = [], A = [], I = [], id = new Int32Array(T).fill(-1);
  const v = (i, j) => {
    const k = j * (n + 1) + i, q = (j + 1) * row + i + 1;
    if (id[k] < 0) {
      id[k] = P.length / 3;
      const x = x0 + i * s, z = z0 + j * s, c = world.creekAt(x, z);
      let foam = 0;
      for (const r of rocks) { const ds = c.s - r.s, dn = Math.abs(c.o - r.o) / (r.r + 0.12 * Math.max(ds, 0)); if (ds > -r.r * 1.5 && ds < 2.4 && dn < 1.5) foam = Math.max(foam, (1 - smooth(0.6, 1.5, dn)) * (1 - smooth(0.3, 2.4, ds))); }
      P.push(x, 0, z); U.push(c.s, c.o); A.push(-H[q], foam, 1 - C[q].pool);
    }
    return id[k];
  };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const q = (j + 1) * row + i + 1;
    if (Math.min(H[q], H[q + 1], H[q + row], H[q + row + 1]) > 0.12 || C[q].e > 2) continue;
    const a = v(i, j), b = v(i + 1, j), c = v(i, j + 1), d = v(i + 1, j + 1); I.push(a, c, b, b, c, d);
  }
  if (!I.length) return { ground, water: null };
  const water = new THREE.BufferGeometry();
  water.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); water.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); water.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); water.setAttribute('aW', new THREE.Float32BufferAttribute(A, 3)); water.setIndex(I);
  return { ground, water };
}
