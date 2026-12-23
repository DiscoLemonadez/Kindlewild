// Sound is made live: wind, water, rain, fire, birds, footsteps and tools.
export class Sound {
  constructor() { this.on = false; this.level = 0.8; }

  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return;
    const c = this.ctx = new A();
    this.out = c.createGain(); this.out.gain.value = this.level; this.out.connect(c.destination);
    const n = c.sampleRate * 3, buf = this.noise = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const bed = (type, freq, q) => {
      const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      s.buffer = buf; s.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = 0;
      s.connect(f); f.connect(g); g.connect(this.out); s.start(0, Math.random() * 3);
      return { f, g };
    };
    this.wind = bed('lowpass', 320, 0.4); this.trees = bed('bandpass', 1500, 0.5);
    this.water = bed('bandpass', 620, 0.6); this.water2 = bed('bandpass', 2100, 0.8);
    this.rain = bed('highpass', 2400, 0.3); this.fire = bed('lowpass', 190, 0.5);
    this.next = {}; this.on = true;
  }
  set(b, v, t = 0.4) { b.g.gain.setTargetAtTime(v, this.ctx.currentTime, t); }

  burst({ freq = 1000, q = 1, len = 0.1, vol = 0.2, type = 'bandpass', slide = 1, delay = 0 }) {
    if (!this.on) return;
    const c = this.ctx, t = c.currentTime + delay, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(Math.max(40, freq * slide), t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(f); f.connect(g); g.connect(this.out); s.start(t, Math.random() * 2, len + 0.05);
  }
  tone({ from, to = from, len = 0.1, vol = 0.05, delay = 0, type = 'sine' }) {
    if (!this.on) return;
    const c = this.ctx, t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + len * 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g); g.connect(this.out); o.start(t); o.stop(t + len + 0.02);
  }

  bird() {
    const v = 0.012 + Math.random() * 0.022, k = Math.random();
    if (k < 0.35) { const f = 3300 + Math.random() * 700; for (let i = 0; i < 3; i++) this.tone({ from: f * (i ? 0.82 : 1), len: i ? 0.2 : 0.3, vol: v, delay: i * 0.3 }); }          // chickadee
    else if (k < 0.7) { const f = 2600 + Math.random() * 1400, n = 5 + Math.random() * 7; for (let i = 0; i < n; i++) this.tone({ from: f * (1 + Math.random() * 0.35), to: f * (0.9 + Math.random() * 0.4), len: 0.07, vol: v, delay: i * 0.095 }); }
    else { const f = 1900 + Math.random() * 500; for (let i = 0; i < 4; i++) this.tone({ from: f * (1 + i * 0.13), to: f * (1.08 + i * 0.13), len: 0.24, vol: v * 0.8, delay: i * 0.21 }); }                       // thrush, rising
  }
  owl() { for (const [d, l] of [[0, 0.28], [0.42, 0.12], [0.6, 0.12], [0.95, 0.4], [1.5, 0.45]]) this.tone({ from: 345, to: 318, len: l, vol: 0.05, delay: d }); }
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
    this.set(this.wind, (0.02 + w.wind * 0.011) * calm); this.wind.f.frequency.setTargetAtTime(230 + w.wind * 26, now, 0.6);
    this.set(this.trees, w.wind * 0.0022 * calm);
    const wet = Math.max(0, 1 - bank / 34); this.set(this.water, wet * wet * 0.11); this.set(this.water2, wet * wet * wet * 0.035);
    this.set(this.rain, Math.min(0.13, w.rain * 0.075) * dry);
    const f = g.env.fireThing, heat = f ? f.fire.heat : 0, d = f ? Math.hypot(f.x - g.p.x, f.z - g.p.z) : 99, close = Math.max(0, 1 - d / 11) * near;
    this.set(this.fire, Math.min(0.3, heat * 0.022) * close);
    if (heat > 1 && Math.random() < dt * (2 + heat * 0.5)) this.burst({ freq: 1200 + Math.random() * 3200, q: 3, len: 0.02 + Math.random() * 0.03, vol: 0.16 * close * Math.random() });
    const every = (k, lo, hi, fn) => { if (N[k] === undefined) N[k] = now + lo * Math.random(); if (now > N[k]) { N[k] = now + lo + Math.random() * (hi - lo); fn(); } };
    // Rain on stretched cloth: many small, dull taps.
    if (cloth && w.rain > 0.05) every('patter', 0.03, 0.03 + 0.12 / (0.4 + w.rain), () => this.burst({ freq: 420 + Math.random() * 520, q: 2.2, len: 0.035 + Math.random() * 0.03, vol: Math.min(0.055, 0.022 + w.rain * 0.02) * (0.5 + Math.random() * 0.5) }));
    if (g.asleep) return;
    // Birds sing by day, most at dawn, and stop when the weather is about to turn.
    if (g.env.light > 0.3 && w.rain < 0.1 && w.coming < 0.45) every('bird', g.hour < 9 ? 2 : 5, g.hour < 9 ? 8 : 19, () => this.bird());
    if (g.env.dark) { every('owl', 60, 200, () => this.owl()); every('night', 45, 160, () => this.burst({ freq: 1700, len: 0.05, vol: 0.09 })); }
    if (g.moving) every('step', 0.92 / g.moving, 0.98 / g.moving, () => (bank <= 0 ? this.work('water') : this.burst({ freq: 900 + Math.random() * 500, q: 0.6, len: 0.1, vol: 0.05 * near, slide: 0.6 })));
    const a = g.current;
    if (a && a.phase === 'work' && a.sound) {
      if (a.sound === 'chop') { if (person.strike) this.work('chop'); }
      else every('work', { saw: 0.62, strike: 0.8, carve: 0.7, blow: 1.3, stone: 0.9, wood: 0.9 }[a.sound] || 0.55, { saw: 0.64, blow: 1.8 }[a.sound] || 1.15, () => this.work(a.sound));
    }
  }
}
