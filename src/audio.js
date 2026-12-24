// The forest is real recordings (see assets/sound/CREDITS.md). Footsteps, tools and the owl are made live, and so is the music.
import { Music, echo } from './music.js';
const LOOPS = { birds: 115, stream: 59, wind: 11.6, rain: 45, fire: 21.6 };        // seconds before each repeats; tools/make-sounds.py prints them
const lerp = (a, b, k) => a + (b - a) * k;

export class Sound {
  constructor() { this.on = false; this.level = 0.8; this.music = true; }

  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return;
    const c = this.ctx = new A();
    this.out = c.createGain(); this.out.gain.value = this.level; this.out.connect(c.destination);
    const n = c.sampleRate * 3, buf = this.noise = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    this.far = c.createConvolver(); this.far.buffer = echo(c, 2.5); this.far.connect(this.out);          // calls from off in the trees
    for (const k in LOOPS) this.bed(k, k === 'wind' ? 2 : 1);
    this.player = new Music(c, c.destination, this.music);
    this.next = {}; this.on = true;
  }
  // One recording, looped. A second copy at another speed keeps a short one from being heard to repeat.
  bed(k, copies) {
    const c = this.ctx, f = c.createBiquadFilter(), g = c.createGain(); f.type = 'lowpass'; f.frequency.value = 9000; f.Q.value = 0.2; g.gain.value = 0; f.connect(g); g.connect(this.out); this[k] = { f, g };
    fetch(`assets/sound/${k}.mp3`).then(r => { if (!r.ok) throw new Error(`${k}: ${r.status}`); return r.arrayBuffer(); }).then(b => c.decodeAudioData(b)).then(buffer => {
      for (let i = 0; i < copies; i++) { const s = c.createBufferSource(), v = c.createGain(); s.buffer = buffer; s.loop = true; s.loopStart = 0.3; s.loopEnd = 0.3 + LOOPS[k]; s.playbackRate.value = i ? 0.81 : 1; v.gain.value = copies > 1 ? 0.7 : 1; s.connect(v); v.connect(f); s.start(0, 0.3 + Math.random() * (LOOPS[k] - 1)); }
      this[k].ready = true;
    }).catch(e => console.warn('No recording for', e.message));
  }
  set(b, v, t = 0.4) { b.g.gain.setTargetAtTime(v, this.ctx.currentTime, t); }
  tint(b, hz, t = 0.6) { b.f.frequency.setTargetAtTime(hz, this.ctx.currentTime, t); }
  setMusic(on) { this.music = on; if (this.player) this.player.set(on); }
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
  snap() { this.burst({ freq: 1500, len: 0.05, vol: 0.35, slide: 0.4 }); this.burst({ freq: 600, len: 0.09, vol: 0.2, delay: 0.03 }); }
  thud() { this.burst({ type: 'lowpass', freq: 260, len: 0.7, vol: 0.9, slide: 0.3 }); this.burst({ freq: 2200, len: 0.9, vol: 0.22, slide: 0.5 }); }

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
    this.set(this.wind, Math.min(0.9, 0.1 + w.wind * 0.045) * breath * calm, 1.5); this.tint(this.wind, 420 + w.wind * 130);
    // The stream is a murmur through the trees from far off, and bright only at the bank.
    const wet = Math.max(0, 1 - bank / 40); this.set(this.stream, wet * wet * 0.75, 0.8); this.tint(this.stream, 500 + wet ** 3 * 8000);
    this.set(this.rain, Math.min(0.85, w.rain * 0.55) * dry, 1.2); this.tint(this.rain, 1500 + 7500 * dry * dry);
    const f = g.env.fireThing, heat = f ? f.fire.heat : 0, d = f ? Math.hypot(f.x - g.p.x, f.z - g.p.z) : 99, close = Math.max(0, 1 - d / 11) * near;
    this.set(this.fire, Math.min(0.9, heat * 0.09) * close); this.tint(this.fire, 1500 + 7000 * close);
    const every = (k, lo, hi, fn) => { if (N[k] === undefined) N[k] = now + lo * Math.random(); if (now > N[k]) { N[k] = now + lo + Math.random() * (hi - lo); fn(); } };
    // Rain on stretched cloth: many small, dull taps.
    if (cloth && w.rain > 0.05) every('patter', 0.03, 0.03 + 0.12 / (0.4 + w.rain), () => this.burst({ freq: 420 + Math.random() * 520, q: 2.2, len: 0.035 + Math.random() * 0.03, vol: Math.min(0.055, 0.022 + w.rain * 0.02) * (0.5 + Math.random() * 0.5) }));
    // Birds sing by day, most at dawn, and stop when the weather is about to turn. They come and go.
    every('flock', 18, 55, () => (this.flock = Math.random() < 0.3 ? 0.08 : 0.35 + Math.random() * 0.65));
    const sing = g.env.light > 0.3 && w.rain < 0.1 && w.coming < 0.45 && !g.asleep ? (g.hour < 9 ? 1 : this.flock ?? 0.6) : 0;
    this.set(this.birds, sing * 0.42 * lerp(0.6, 1, near), 3);
    this.player.update(!!g.env.dark);
    if (g.asleep) return;
    if (g.env.dark) { every('owl', 60, 200, () => this.owl()); every('night', 45, 160, () => this.burst({ freq: 1100, len: 0.07, vol: 0.1, soft: 0.006, to: this.far })); }
    if (g.moving) every('step', 0.92 / g.moving / (this.speed || 1), 0.98 / g.moving / (this.speed || 1), () => (bank <= 0 ? this.work('water') : this.burst({ type: 'lowpass', freq: 700 + Math.random() * 500, q: 0.4, len: 0.16, vol: 0.055 * near, slide: 0.45, soft: 0.02 })));
    const a = g.current;
    if (a && a.phase === 'work' && a.sound) {
      if (a.sound === 'chop') { if (person.strike) this.work('chop'); }
      else every('work', { saw: 0.62, strike: 0.8, carve: 0.7, blow: 1.3, stone: 0.9, wood: 0.9 }[a.sound] || 0.55, { saw: 0.64, blow: 1.8 }[a.sound] || 1.15, () => this.work(a.sound));
    }
  }
}
