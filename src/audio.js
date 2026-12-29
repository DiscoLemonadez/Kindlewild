// The forest is real recordings (see assets/sound/CREDITS.md). Footsteps, tools, the owl and splitting trees are made live, and so is the music.
// src/farsound.js says when something far off is heard, and what the wind blows through.
import { isCloth, flapOf } from './canvas.js';
import { Music, echo } from './music.js';
import { life } from './fire.js';
import { Strings } from './strings.js';
import { windThrough } from './farsound.js';
const LOOPS = { birds: 115, stream: 59, wind: 11.6, rain: 45, fire: 21.6, needles: 40, leaves: 35, ridge: 37 };        // seconds before each repeats; tools/make-sounds.py prints them
// Heard once at a time. Each kind has a few, so the same one never comes twice running.
const CLIPS = { wolves: ['wolves_1', 'wolves_2'], howl: ['howl_1', 'howl_2'], ice: ['ice_1', 'ice_2', 'ice_3', 'ice_4'] };
const loud = v => 2 * v * v;          // the slider at 0.7 is the level each sound was made for
const lerp = (a, b, k) => a + (b - a) * k;

export class Sound {
  constructor() { this.on = false; this.level = 0.8; this.music = true; this.mix = { river: 0.7, nature: 0.7, music: 0.7 }; }

  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return;
    const c = this.ctx = new A();
    this.out = c.createGain(); this.out.gain.value = this.level; this.out.connect(c.destination);
    // The river, the rest of the forest and the music each have their own volume, under the one for everything.
    this.part = {}; for (const k in this.mix) { const g = this.part[k] = c.createGain(); g.gain.value = loud(this.mix[k]); g.connect(this.out); }
    const n = c.sampleRate * 3, buf = this.noise = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    this.far = c.createConvolver(); this.far.buffer = echo(c, 2.5); this.far.connect(this.out);          // calls from off in the trees
    this.away = c.createConvolver(); this.away.buffer = echo(c, 4); this.away.connect(this.part.nature);        // the whole valley, for what comes from beyond the trees
    for (const k in LOOPS) this.bed(k, k === 'wind' ? 2 : 1);
    this.clips = {}; this.lastClip = {}; this.calling = [];
    for (const k in CLIPS) for (const n of CLIPS[k]) this.fetch(n).then(b => (this.clips[n] = b)).catch(e => console.warn('No recording for', e.message));
    // The low breath of a big fire, under the crackle.
    { const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = buf; s.loop = true; s.playbackRate.value = 0.6; f.type = 'lowpass'; f.frequency.value = 210; f.Q.value = 0.5; g.gain.value = 0; s.connect(f); f.connect(g); g.connect(this.out); s.start(); this.roar = { f, g }; }
    this.player = new Music(c, this.part.music, this.music);
    this.strings = new Strings(c, this.out, this.player.room);
    this.next = {}; this.on = true;
  }
  fetch(k) { return fetch(`assets/sound/${k}.mp3`).then(r => { if (!r.ok) throw new Error(`${k}: ${r.status}`); return r.arrayBuffer(); }).then(b => this.ctx.decodeAudioData(b)); }
  // One recording, looped. A second copy at another speed keeps a short one from being heard to repeat.
  bed(k, copies) {
    const c = this.ctx, f = c.createBiquadFilter(), g = c.createGain(); f.type = 'lowpass'; f.frequency.value = 9000; f.Q.value = 0.2; g.gain.value = 0; f.connect(g); g.connect(k === 'fire' ? this.out : this.part[k === 'stream' ? 'river' : 'nature']); this[k] = { f, g };
    this.fetch(k).then(buffer => {
      for (let i = 0; i < copies; i++) { const s = c.createBufferSource(), v = c.createGain(); s.buffer = buffer; s.loop = true; s.loopStart = 0.3; s.loopEnd = 0.3 + LOOPS[k]; s.playbackRate.value = i ? 0.81 : 1; v.gain.value = copies > 1 ? 0.7 : 1; s.connect(v); v.connect(f); s.start(0, 0.3 + Math.random() * (LOOPS[k] - 1)); }
      this[k].ready = true;
    }).catch(e => console.warn('No recording for', e.message));
  }
  set(b, v, t = 0.4) { b.g.gain.setTargetAtTime(v, this.ctx.currentTime, t); }
  tint(b, hz, t = 0.6) { b.f.frequency.setTargetAtTime(hz, this.ctx.currentTime, t); }
  setMusic(on) { this.music = on; if (this.player) this.player.set(on); }
  /** What the player set, 0 to 1. k: all, river, nature or music. */
  volume(k, v) {
    if (k === 'all') { this.level = v; if (this.out) this.out.gain.setTargetAtTime(v, this.ctx.currentTime, 0.04); return; }
    this.mix[k] = v; if (this.part && !(k === 'music' && this.owned)) this.part[k].gain.setTargetAtTime(loud(v), this.ctx.currentTime, 0.04);
  }
  // Quiet while the page is out of sight.
  hush(on) { if (this.ctx) on ? this.ctx.suspend() : this.ctx.resume(); }

  burst({ freq = 1000, q = 1, len = 0.1, vol = 0.2, type = 'bandpass', slide = 1, delay = 0, soft = 0, to = this.out }) {
    if (!this.on) return;
    const c = this.ctx, t = c.currentTime + delay, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(Math.max(40, freq * slide), t + len);
    if (soft) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + soft); } else g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(f); f.connect(g); g.connect(to); s.start(t, Math.random() * 2, len + 0.05);
  }
  tone({ from, to = from, len = 0.1, vol = 0.05, delay = 0, type = 'sine', out = this.out }) {
    if (!this.on) return;
    const c = this.ctx, t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + len * 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + len + 0.02);
  }

  owl() { for (const [d, l] of [[0, 0.28], [0.42, 0.12], [0.6, 0.12], [0.95, 0.4], [1.5, 0.45]]) this.tone({ from: 345, to: 318, len: l, vol: 0.05, delay: d, out: this.far }); }
  flutter() { for (let i = 0; i < 22; i++) this.burst({ freq: 900 + Math.random() * 900, q: 0.8, len: 0.045, vol: 0.075 * (1 - i / 26), delay: i * 0.055 + Math.random() * 0.03, soft: 0.008, to: this.far }); }
  // Animals, near and far. d.d: how far off. What is far goes through the trees first.
  beast(d) {
    if (!this.on) return; const far = d.d || 0, v = Math.max(0.12, 1 - far / 45), to = far > 14 ? this.far : this.out, r = Math.random;
    if (d.what === 'flush') { for (let i = 0; i < 20; i++) this.burst({ type: 'lowpass', freq: 420 + r() * 260, q: 0.9, len: 0.05, vol: 0.42 * v * (1 - i / 24), delay: i * 0.041, soft: 0.006, to }); this.burst({ freq: 2600, q: 0.6, len: 0.5, vol: 0.09 * v, slide: 0.6, to }); }
    else if (d.what === 'ducks') { for (let i = 0; i < 26; i++) this.burst({ type: 'lowpass', freq: 520 + r() * 300, q: 0.8, len: 0.06, vol: 0.3 * v * (1 - i / 30), delay: i * 0.055 + r() * 0.02, soft: 0.006, to }); this.burst({ freq: 1500, q: 0.5, len: 0.8, vol: 0.16 * v, slide: 0.6, soft: 0.03, to }); for (let i = 0; i < 6; i++) this.tone({ from: 430 + r() * 60, to: 330, len: 0.13, vol: 0.045 * v, delay: 0.15 + i * 0.21 + r() * 0.06, type: 'sawtooth', out: to }); }
    else if (d.what === 'scold') { const n = 9 + Math.floor(r() * 12); for (let i = 0; i < n; i++) this.burst({ freq: 3300 + r() * 500 - i * 35, q: 7, len: 0.032, vol: 0.3 * v * (0.6 + r() * 0.4), delay: i * 0.068, to }); }
    else if (d.what === 'jay') { const n = r() < 0.5 ? 1 : 3; for (let i = 0; i < n; i++) this.tone({ from: 1500 + r() * 200, to: 1050, len: 0.2, vol: 0.05 * v, delay: i * 0.26, type: 'triangle', out: to }); }
    else if (d.what === 'thump') { this.burst({ type: 'lowpass', freq: 190, len: 0.09, vol: 0.4 * v, to }); this.burst({ freq: 1900, q: 0.6, len: 0.35, vol: 0.09 * v, slide: 0.6, delay: 0.05, soft: 0.03, to }); }
    else if (d.what === 'rustle') for (let i = 0; i < 5; i++) this.burst({ freq: 2200 + r() * 1400, q: 0.8, len: 0.16, vol: 0.13 * v, delay: i * 0.33 + r() * 0.15, soft: 0.02, to });
    else if (d.what === 'moose') { const k = Math.max(0.35, 1 - far / 260); this.tone({ from: 118, to: 92, len: 1.5, vol: 0.2 * k, type: 'sawtooth', out: this.far }); this.tone({ from: 236, to: 180, len: 1.4, vol: 0.05 * k, delay: 0.04, out: this.far }); for (let i = 0; i < 3; i++) this.burst({ freq: 700 + r() * 500, q: 1, len: 0.1, vol: 0.22 * k, slide: 0.5, delay: 2.4 + i * 0.5 + r() * 0.3, to: this.far }); }
    else if (d.what === 'snort') this.burst({ freq: 520, q: 0.7, len: 0.55, vol: 0.4 * v, slide: 0.6, soft: 0.06, to });
    else if (d.what === 'crash') for (let i = 0; i < 9; i++) { this.burst({ type: 'lowpass', freq: 170, len: 0.16, vol: 0.5 * v, delay: i * 0.2 + r() * 0.05, to }); this.burst({ freq: 1200 + r() * 900, len: 0.08, vol: 0.2 * v, slide: 0.4, delay: i * 0.2 + r() * 0.12, to }); }
    else if (d.what === 'hit') this.burst({ type: 'lowpass', freq: 330, len: 0.1, vol: 0.5 * v, slide: 0.5, delay: 0.12, to });
  }
  // ---------- far off ----------
  // e: { what, a: where from, near: 0 to 1, answer, dull }. right: the way right points on the screen, so it comes from the side it is on.
  heardFar(e, right) {
    if (!this.on) return; const now = this.ctx.currentTime, side = right ? Math.sin(e.a) * right.x + Math.cos(e.a) * right.z : 0, near = e.near ?? 0.6;
    if (e.what === 'quiet') { for (const g of this.calling) g.gain.setTargetAtTime(0, now, 0.25); this.calling = []; return; }          // they all stop at once
    if (!e.pack) { if (now < (this.farNext || 0)) return; this.farNext = now + 5; }          // asleep, or at high speed, the hours go by faster than they can be heard
    if (e.what === 'tree') return this.split(near, side);
    if (e.what === 'ice') return this.clip('ice', { vol: 0.95 * (0.3 + 0.7 * near) * (1 - 0.55 * (e.dull || 0)), side, bright: (500 + 5500 * near * near) * (1 - 0.5 * (e.dull || 0)), dry: near * near, rate: 0.85 + Math.random() * 0.25 });
    if (e.pack) this.heardFar({ what: 'quiet' }); else if (now < (this.wolvesUntil || 0)) return;
    const first = this.clip(near > 0.35 || e.pack ? 'wolves' : 'howl', { vol: 0.2 + 0.45 * near, side: side * 0.8, bright: 1100 + 2600 * near, dry: 0.25 * near, rate: 0.96 + Math.random() * 0.08 });
    this.wolvesUntil = now + first + 8;
    // The others are farther off, on another side, and take a moment to reply.
    if (e.answer) { const wait = first * 0.75 + 2 + Math.random() * 5; this.wolvesUntil = now + wait + 20; this.clip(Math.random() < 0.5 ? 'howl' : 'wolves', { vol: 0.16 + 0.2 * near, side: side > 0 ? -0.75 : 0.75, bright: 900 + 900 * near, dry: 0.05, rate: 0.9 + Math.random() * 0.06, delay: wait }); }
  }
  // One recording from off in the country. bright: how much of the high sound is left after the trees. Returns how long it lasts.
  clip(kind, { vol, side = 0, bright = 4000, dry = 0.2, rate = 1, delay = 0 }) {
    const have = CLIPS[kind].filter(n => this.clips[n]), fresh = have.filter(n => n !== this.lastClip[kind]), n = (fresh.length ? fresh : have)[Math.floor(Math.random() * (fresh.length || have.length))]; if (!n) return 0;
    this.lastClip[kind] = n; const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(), d = c.createGain(), w = c.createGain();
    s.buffer = this.clips[n]; s.playbackRate.value = rate; f.type = 'lowpass'; f.Q.value = 0.3; f.frequency.value = bright * (1 - 0.6 * (this.walled || 0)); g.gain.value = vol * (kind === 'howl' ? 0.65 : 1) * (1 - 0.35 * (this.walled || 0)); p.pan.value = Math.max(-0.9, Math.min(0.9, side)); d.gain.value = dry; w.gain.value = 1 - 0.6 * dry;
    s.connect(f); f.connect(g); g.connect(p); p.connect(d); d.connect(this.part.nature); p.connect(w); w.connect(this.away); s.start(c.currentTime + delay);
    this.calling.push(g); s.onended = () => (this.calling = this.calling.filter(q => q !== g)); return s.buffer.duration / rate;
  }
  // A trunk splitting in the cold: one hard crack, a knock under it, sometimes a second, and then the woods giving it back.
  split(near, side = 0) {
    const c = this.ctx, p = c.createStereoPanner(), d = c.createGain(), v = 3 * (0.25 + 0.75 * near) * (1 - 0.4 * (this.walled || 0)); p.pan.value = side * 0.8; d.gain.value = near * near; p.connect(d); d.connect(this.part.nature); p.connect(this.away);
    const hit = (k, delay) => { this.burst({ type: 'highpass', freq: 900, q: 0.5, len: 0.028, vol: 0.8 * v * k * near, delay, to: p }); this.burst({ freq: 1500 + Math.random() * 500, q: 0.7, len: 0.07, vol: 1.3 * v * k, slide: 0.4, delay, to: p }); this.burst({ type: 'lowpass', freq: 300, q: 0.8, len: 0.2, vol: 1.1 * v * k, slide: 0.4, delay: delay + 0.004, to: p }); };
    hit(1, 0); if (Math.random() < 0.4) hit(0.35, 0.06 + Math.random() * 0.12); setTimeout(() => p.disconnect(), 7000);
  }

  // ---------- the plane that brings him in (src/opening.js) ----------
  flight() {
    this.ready = !this.on || !!this.plane; if (this.ready) return;
    const names = ['plane_in', 'plane_idle', 'plane_out'];
    Promise.all(names.map(n => this.fetch(n))).then(all => {
      this.plane = Object.fromEntries(names.map((n, i) => [n, all[i]])); this.ready = true;
    }).catch(e => { console.warn('No recording for', e.message); this.ready = true; });
  }
  // Its engine ticking over, from 0 to 1. turn: how far it has caught, while it starts.
  engine({ power, turn = 1 }) {
    if (!this.on || !this.plane) return; const c = this.ctx;
    if (!this.idle) { if (!power) return; const s = c.createBufferSource(), g = c.createGain(); s.buffer = this.plane.plane_idle; s.loop = true; s.loopStart = 0.3; s.loopEnd = 13.3; g.gain.value = 0; s.connect(g); g.connect(this.part.nature); s.start(0, 0.3); this.idle = { s, g }; }
    this.idle.g.gain.setTargetAtTime(power * 6, c.currentTime, 0.18); this.idle.s.playbackRate.setTargetAtTime(0.55 + 0.45 * turn, c.currentTime, 0.1);
  }
  pass(n, from, vol, fade) { const c = this.ctx, s = c.createBufferSource(), g = c.createGain(); s.buffer = this.plane[n]; g.gain.value = 0; g.gain.setTargetAtTime(vol, c.currentTime, fade); s.connect(g); g.connect(this.part.nature); s.start(0, from); return { s, g }; }
  arrive(loud = 1) { if (this.on && this.plane) this.coming = this.pass('plane_in', 1, 0.9 * loud, 0.3); }
  touchdown(feet) {
    if (feet === 'floats') { this.burst({ type: 'lowpass', freq: 2600, q: 0.3, len: 4.2, vol: 0.34, slide: 0.18, soft: 0.12, to: this.part?.nature }); this.burst({ freq: 700, q: 0.5, len: 1.2, vol: 0.3, slide: 0.5, soft: 0.05, to: this.part?.nature }); }
    else if (feet === 'skis') this.burst({ freq: 1500, q: 0.4, len: 4.6, vol: 0.2, slide: 0.3, soft: 0.2, to: this.part?.nature });
    else { this.burst({ type: 'lowpass', freq: 170, q: 0.7, len: 0.4, vol: 0.5, to: this.part?.nature }); for (let i = 0; i < 46; i++) this.burst({ freq: 900 + Math.random() * 900, q: 0.7, len: 0.12, vol: 0.13 * (1 - i / 60), delay: i * 0.085 + Math.random() * 0.04, soft: 0.01, to: this.part?.nature }); }
  }
  crank() { for (let i = 0; i < 5; i++) this.burst({ type: 'lowpass', freq: 260, q: 1.5, len: 0.12, vol: 0.3, delay: i * 0.19, soft: 0.02, to: this.part?.nature }); }
  // It opens up and goes, and is heard for a long time after it is out of sight. late: only the end of that.
  leave(late, loud = 1) { if (!this.on || !this.plane) return; if (this.coming) this.coming.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.2); this.pass('plane_out', late ? 22 : 0, (late ? 0.7 : 1) * loud, late ? 1 : 0.2); }
  // Nothing of it is kept once it has gone.
  flown() { if (this.idle) { this.idle.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.2); this.idle.s.stop(this.ctx.currentTime + 2); this.idle = null; } this.plane = this.coming = null; this.ready = false; }

  shot({ arm }) { if (arm === 'bow') { this.tone({ from: 190, to: 120, len: 0.16, vol: 0.12, type: 'triangle' }); this.burst({ freq: 2600, q: 0.8, len: 0.22, vol: 0.07, slide: 0.5 }); } else if (arm === 'sling') this.burst({ freq: 1500, q: 2, len: 0.06, vol: 0.2 }); else this.burst({ freq: 900, q: 0.6, len: 0.22, vol: 0.1, slide: 1.6, soft: 0.05 }); if (arm !== 'bow') this.burst({ type: 'lowpass', freq: 360, len: 0.12, vol: 0.3, delay: 0.38 }); }
  shout() { for (const [f, k] of [[210, 0], [250, 0.02], [420, 0]]) this.tone({ from: f, to: f * 0.8, len: 0.38, vol: 0.09, delay: k, type: 'sawtooth' }); this.burst({ freq: 900, q: 1, len: 0.3, vol: 0.12, soft: 0.04 }); }
  snap() { this.burst({ freq: 1500, len: 0.05, vol: 0.35, slide: 0.4 }); this.burst({ freq: 600, len: 0.09, vol: 0.2, delay: 0.03 }); }
  thud() { this.burst({ type: 'lowpass', freq: 260, len: 0.7, vol: 0.9, slide: 0.3 }); this.burst({ freq: 2200, len: 0.9, vol: 0.22, slide: 0.5 }); }

  // The fire's own voice, so its state is known without looking. vol: how much of it reaches the ear, 0 to 1.
  // Crackle comes in little runs, most of them small and a few sharp.
  pop(vol) { const r = Math.random(), v = vol * (0.3 + 0.7 * r * r), n = r > 0.55 ? 1 + Math.floor(Math.random() * 3) : 0; this.burst({ freq: 1200 + Math.random() * 2400, q: 1.6, len: 0.025 + r * 0.045, vol: 0.95 * v, slide: 0.5 }); for (let i = 1; i <= n; i++) this.burst({ freq: 900 + Math.random() * 2600, q: 2, len: 0.02 + Math.random() * 0.03, vol: 0.6 * v / i, delay: i * 0.05 + Math.random() * 0.06 }); }
  // One dull knock of settling wood.
  tick(vol) { const v = vol * (0.65 + Math.random() * 0.35); this.burst({ freq: 480 + Math.random() * 320, q: 3, len: 0.07, vol: 1.15 * v, slide: 0.7 }); if (Math.random() < 0.3) this.burst({ freq: 420, q: 3, len: 0.06, vol: 0.6 * v, delay: 0.09 + Math.random() * 0.12 }); }
  hiss(vol, len = 1.4) { this.burst({ freq: 4600 + Math.random() * 1200, q: 0.6, len, vol: 0.15 * vol, slide: 0.7, soft: len * 0.3 }); }
  whoosh(vol) { this.burst({ type: 'lowpass', freq: 260, q: 0.6, len: 0.9, vol: 0.3 * vol, slide: 2.6, soft: 0.3 }); }
  sizzle(vol) { this.burst({ freq: 4200, q: 0.4, len: 2.8, vol: 0.26 * vol, slide: 0.4, soft: 0.1 }); for (let i = 0; i < 3; i++) this.burst({ freq: 700, q: 3, len: 0.06, vol: 0.3 * vol, delay: 0.3 + i * 0.5 + Math.random() * 0.3 }); }
  // Roaring, crackling, dying down, out. Each sounds different, and all carry about as far as you can walk and still hurry back.
  hearth(t, d, near, now, every) {
    const f = t && t.fire, alight = f => f.pieces.some(p => p.lit), lit = !!f && alight(f), heat = f ? f.heat : 0, far = Math.max(0, 1 - d / 28), close = far ** 1.3 * near, sharp = far * near;      // knocks and pops carry further than the bed
    const left = lit ? life(f) : 0, strong = Math.min(1, Math.max(0, (heat - 2.6) / 5)) * left, big = Math.min(1, Math.max(0, (heat - 7) / 5)) * left, weak = heat < 3.2 || left < 0.8;      // hot coals under the last scrap of wood still sound like a fire dying
    const breath = 1 + 0.2 * Math.sin(now * 1.7) + 0.14 * Math.sin(now * 4.3 + 1) + 0.1 * Math.sin(now * 7.1 + 2);
    this.set(this.fire, lit ? (0.1 + 0.75 * strong + 0.1 * big) * close : 0); this.tint(this.fire, 700 + 7600 * strong * (0.35 + 0.65 * far));
    this.set(this.roar, lit ? big * 0.45 * close * breath : 0, 0.25); this.tint(this.roar, 170 + big * 190);
    if (lit && sharp > 0.02) {
      if (weak) { every('tick', 0.9, 2.8, () => this.tick(sharp)); every('hiss', 2.5, 6, () => this.hiss(sharp)); }
      else every('pop', 0.5 - 0.4 * strong, 1.6 - 1.05 * strong - 0.15 * big, () => this.pop(sharp * (0.5 + 0.5 * strong)));
      if (f.pieces.some(p => p.lit && p.wet > 0.3)) every('steam', 2, 5, () => this.hiss(sharp, 2));
    }
    if (f && !lit && heat > 0.4 && sharp > 0.02) every('ember', 4, 10, () => this.tick(sharp * 0.6));                      // coals, ticking to themselves
    // Wood catching, and the end of it, heard once as they happen. Fast time or a gust can bring several together, so each keeps its distance from the last.
    // The fire heard last frame is asked, not the nearest one, since a dead fire can lose that place at once.
    const n = lit ? f.pieces.filter(p => p.lit && p.cls !== 'tinder').length : 0, h = this.heard, N = this.next, once = (k, gap, fn) => { if (!(now < N[k])) { N[k] = now + gap; fn(); } };
    if (h && h.t === t && n > h.n) once('caught', 5, () => this.whoosh(close));
    if (h && h.lit && !alight(h.t.fire)) once('out', 12, () => this.sizzle(h.sharp));
    this.heard = f ? { t, n, lit, sharp } : null;
  }

  // One stroke or motion of the job in hand.
  work(kind) {
    const r = Math.random();
    if (kind === 'chop') { this.burst({ freq: 850 + r * 200, q: 2.5, len: 0.09, vol: 0.55, slide: 0.45 }); this.burst({ type: 'lowpass', freq: 240, len: 0.14, vol: 0.5 }); }
    else if (kind === 'saw') this.burst({ freq: 1700 + r * 500, q: 1.4, len: 0.3, vol: 0.12, slide: 1.35 });
    else if (kind === 'snap') r < 0.45 ? this.snap() : this.burst({ freq: 2600, len: 0.12, vol: 0.06 });
    else if (kind === 'rustle' || kind === 'peel') this.burst({ freq: 3000 + r * 1500, q: 0.7, len: 0.22, vol: 0.09, slide: 0.8 });
    else if (kind === 'dig') this.burst({ freq: 700 + r * 300, q: 0.8, len: 0.2, vol: 0.15, slide: 0.6 });
    else if (kind === 'stone') this.burst({ freq: 2300 + r * 700, q: 6, len: 0.06, vol: 0.3 });
    else if (kind === 'strike') { this.burst({ freq: 5200, q: 1.5, len: 0.16, vol: 0.16, slide: 0.7 }); }
    else if (kind === 'carve') this.burst({ freq: 2100 + r * 500, q: 2, len: 0.17, vol: 0.06, slide: 1.3 });
    else if (kind === 'wood') this.burst({ freq: 480 + r * 180, q: 5, len: 0.09, vol: 0.35 });
    else if (kind === 'water' || kind === 'boil') for (let i = 0; i < 3; i++) this.tone({ from: 380 + Math.random() * 500, to: 700 + Math.random() * 700, len: 0.07, vol: 0.04, delay: i * 0.09 });
    else if (kind === 'blow') this.burst({ freq: 900, q: 0.4, len: 0.7, vol: 0.08, slide: 0.7 });
    else if (kind === 'eat') this.burst({ freq: 1400, len: 0.07, vol: 0.05 });
  }

  update(g, zoom, person, dt) {
    if (!this.on || !g.env) return;
    const w = g.env.weather, now = this.ctx.currentTime, near = 1.15 - Math.min(0.6, (zoom - 15) / 65), N = this.next;
    const bank = Math.max(0, g._cover.bank), roof = g.env.roof || { rain: 0, wind: 0 }, cloth = roof.thing && roof.thing.type === 'tarp';
    // A roof is heard as well as felt: the more it stops, the quieter it is under it.
    const calm = 1 - roof.wind * 0.6, dry = 1 - roof.rain * (cloth ? 0.35 : 0.6);
    // Wind gets louder and brighter as it rises. It never holds still, so it breathes a little.
    const breath = 1 + 0.25 * Math.sin(now * 0.23) + 0.15 * Math.sin(now * 0.61 + 2);
    const high = g._cover && g._cover.high || 0, blow = w.wind * (1 + 1.1 * high) + 5 * high;
    // What it blows through where he is: spruce needles hiss, leaves rattle, open ground only roars low, and a ridge howls. Behind a wall all of it is dull and far away.
    if (!this.thru || g !== this.thruOf || now > this.thruAt) { this.thruOf = g; this.thruAt = now + 1; this.thru = windThrough(g); }
    const q = this.thru, lee = 0.55 + 0.45 * (g.lull ?? 1), gust = 1 + 0.5 * Math.sin(now * 0.37 + 1) * Math.sin(now * 0.13), much = Math.min(1.6, blow / 7), dull = 1 - 0.65 * roof.wind; this.walled = roof.wind;
    this.set(this.wind, Math.min(0.9, (0.07 + blow * 0.045) * (0.6 + 0.5 * q.open + 0.4 * q.ridge)) * breath * calm * lee, 1.5); this.tint(this.wind, (420 + blow * 130) * dull);
    this.set(this.needles, Math.min(0.8, (0.03 + 0.36 * much) * q.needles) * gust * calm, 1.5); this.tint(this.needles, (900 + 3600 * Math.min(1, much)) * dull);
    this.set(this.leaves, Math.min(0.6, 0.36 * much * q.leaves) * breath * calm, 1.2); this.tint(this.leaves, (1800 + 5000 * Math.min(1, much)) * dull);
    this.set(this.ridge, Math.min(0.8, 0.55 * much * q.ridge) * gust * calm * lee, 1.5); this.tint(this.ridge, (900 + 2600 * Math.min(1, much)) * dull);
    // The stream is a murmur through the trees from far off, and bright only at the bank.
    const wet = Math.max(0, 1 - bank / 40), F = g.world.places && g.world.places.falls(), roar = F ? Math.max(0, 1 - Math.hypot(F.x - g.p.x, F.z - g.p.z) / 110) ** 2 * (1 - 0.7 * Math.min(1, (g.season.ice || 0) * 4)) : 0;          // the waterfall is heard a long way off
    this.set(this.stream, Math.max(wet * wet * 0.4, roar * 0.85), 0.8); this.tint(this.stream, 500 + Math.max(wet ** 3, roar) * 8000);
    this.set(this.rain, Math.min(0.85, w.rain * 0.55) * dry, 1.2); this.tint(this.rain, 1500 + 7500 * dry * dry);
    const every = (k, lo, hi, fn) => { if (N[k] === undefined) N[k] = now + lo * Math.random(); if (now > N[k]) { N[k] = now + lo + Math.random() * (hi - lo); fn(); } };
    const f = g.env.fireThing; this.hearth(f, f ? Math.hypot(f.x - g.p.x, f.z - g.p.z) : 99, near, now, every);
    // Rain on stretched cloth: many small, dull taps.
    if (cloth && w.rain > 0.05) every('patter', 0.03, 0.03 + 0.12 / (0.4 + w.rain), () => this.burst({ freq: 420 + Math.random() * 520, q: 2.2, len: 0.035 + Math.random() * 0.03, vol: Math.min(0.055, 0.022 + w.rain * 0.02) * (0.5 + Math.random() * 0.5) }));
    // Loose cloth snapping in the wind, close by.
    if (g !== this.clothOf || now > (this.clothAt || 0)) { this.clothOf = g; this.clothAt = now + 1; this.snapping = g.things.reduce((n, t) => { const d = isCloth(t) ? Math.hypot(t.x - g.p.x, t.z - g.p.z) : 99; return d < 14 ? Math.max(n, (flapOf(g, t) - 0.3) * (1 - d / 14)) : n; }, 0); }
    if (this.snapping > 0.03) every('snap', 0.5, 2.4 - Math.min(1.4, this.snapping * 2), () => { for (let i = 0; i < 1 + Math.random() * 3; i++) this.burst({ type: 'lowpass', freq: 520 + Math.random() * 380, q: 0.8, len: 0.07, vol: 0.22 * Math.min(1, this.snapping) * near * (0.5 + Math.random() * 0.5), delay: i * 0.09, soft: 0.01 }); });
    // Birds sing by day, most at dawn, and stop when the weather is about to turn. They come and go.
    every('flock', 18, 55, () => (this.flock = Math.random() < 0.3 ? 0.08 : 0.35 + Math.random() * 0.65));
    const sing = g.env.light > 0.3 && w.rain < 0.1 && w.coming < 0.45 && !g.asleep ? (g.hour < 9 ? 1 : this.flock ?? 0.6) : 0;
    this.set(this.birds, sing * (1 - (g.hushed || 0)) * 0.42 * lerp(0.6, 1, near), 3);
    // While he makes music himself, the other music waits.
    const own = !g.asleep && g.current && g.current.play ? g.current : null;
    if (!!own !== !!this.owned) { this.owned = !!own; this.part.music.gain.setTargetAtTime(own ? 0 : loud(this.mix.music), now, own ? 0.8 : 3); }
    this.strings.update(own && own.play);
    this.player.update(!!g.env.dark);
    if (g.asleep) return;
    if (g.env.dark) { every('owl', 60, 200, () => this.owl()); every('night', 45, 160, () => this.burst({ freq: 1100, len: 0.07, vol: 0.1, soft: 0.006, to: this.far })); }
    if (g.moving && person.step) (bank <= 0 ? this.work('water') : this.burst({ type: 'lowpass', freq: 700 + Math.random() * 500, q: 0.4, len: 0.16, vol: 0.055 * near, slide: 0.45, soft: 0.02 }));          // heard as each foot lands
    const a = g.current;
    if (a && a.phase === 'work' && a.sound && a.sound !== 'strum') {
      if (a.sound === 'whistle') every('whistle', 1.6, 2.6, () => this.strings.whistle());
      else if (a.sound === 'tune') every('tune', 0.9, 1.5, () => this.strings.tuning());
      else if (a.sound === 'chop') { if (person.strike) this.work('chop'); }
      else every('work', { saw: 0.62, strike: 0.8, carve: 0.7, blow: 1.3, stone: 0.9, wood: 0.9 }[a.sound] || 0.55, { saw: 0.64, blow: 1.8 }[a.sound] || 1.15, () => this.work(a.sound));
    }
  }
}
