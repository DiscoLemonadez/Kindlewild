// The homemade guitar and the willow whistle, played live. Four gut strings, tuned low and open. How it sounds follows from his
// practice and from how well the strings have held their tune: at first he hunts for the notes, and in time they run together.
const OPEN = [50, 57, 62, 66];                                       // D A D F sharp
const CHORDS = { D: [50, 57, 62, 66], G: [50, 59, 62, 67], A: [52, 57, 61, 64], Bm: [50, 59, 62, 66], Em: [52, 59, 64, 67] };
// Each tune is a few bars: a chord, and what the high string sings over it. A number is a note, 0 lets it ring.
const TUNES = [
  [['D', 74, 0, 73, 71], ['G', 71, 0, 69, 67], ['D', 69, 66, 69, 0], ['A', 69, 0, 0, 0], ['D', 74, 0, 73, 71], ['G', 71, 74, 71, 67], ['A', 69, 67, 66, 64], ['D', 66, 0, 62, 0]],
  [['Bm', 66, 69, 71, 0], ['G', 71, 69, 67, 0], ['D', 66, 69, 66, 62], ['A', 64, 0, 0, 0], ['Bm', 66, 69, 71, 74], ['G', 71, 0, 67, 0], ['A', 69, 64, 66, 64], ['D', 62, 0, 0, 0]],
  [['D', 69, 0, 66, 69], ['Em', 71, 0, 67, 0], ['G', 74, 71, 69, 67], ['D', 66, 0, 0, 0], ['Em', 67, 71, 67, 64], ['A', 64, 69, 64, 0], ['G', 67, 66, 64, 62], ['D', 62, 0, 0, 0]],
];
const hz = n => 440 * 2 ** ((n - 69) / 12), r = Math.random;

export class Strings {
  constructor(ctx, out, room) {
    this.ctx = ctx; this.bank = new Map(); this.playing = false; this.tune = 0; this.bar = 0; this.next = 0;
    this.gain = ctx.createGain(); this.gain.gain.value = 0;
    // The hollow log: a low hum where the body rings, and little above it.
    const hum = ctx.createBiquadFilter(), top = ctx.createBiquadFilter(), wet = ctx.createGain(); hum.type = 'peaking'; hum.frequency.value = 205; hum.Q.value = 1.6; hum.gain.value = 7; top.type = 'lowpass'; top.frequency.value = 3400; top.Q.value = 0.3; wet.gain.value = 0.22;
    this.body = hum; hum.connect(top); top.connect(this.gain); this.gain.connect(out); this.gain.connect(wet); if (room) { wet.connect(room); }
    this.air = ctx.createGain(); this.air.gain.value = 1; this.air.connect(out);
  }
  // One plucked string, worked out once for each note: a burst of noise that goes round and round and softens each time.
  string(n) {
    if (this.bank.has(n)) return this.bank.get(n);
    const c = this.ctx, sr = 24000, len = Math.floor(sr * 2.4), b = c.createBuffer(1, len, sr), d = b.getChannelData(0), per = sr / hz(n), N = Math.floor(per - 0.5), frac = per - 0.5 - N, loop = new Float32Array(N + 1); let low = 0, sum = 0, peak = 0;
    for (let i = 0; i <= N; i++) { low += (r() * 2 - 1 - low) * 0.42; loop[i] = low; sum += low; } for (let i = 0; i <= N; i++) loop[i] -= sum / (N + 1);
    // Reads between two samples, so the pitch is true, and loses a little each round.
    const line = new Float32Array(len), keep = Math.pow(0.001, 1 / (hz(n) * 2.6));
    for (let i = 0; i < len; i++) { if (i <= N + 1) line[i] = loop[i % (N + 1)]; else { const a = line[i - N] * (1 - frac) + line[i - N - 1] * frac, p = line[i - N - 1] * (1 - frac) + line[i - N - 2] * frac; line[i] = keep * (a + p) * 0.5; } peak = Math.max(peak, Math.abs(line[i])); }
    for (let i = 0; i < len; i++) d[i] = line[i] / peak * Math.min(1, i / 40) * Math.min(1, (len - i) / 2400);
    this.bank.set(n, b); return b;
  }
  // off: how far out of tune, in cents. mute: a finger not quite on the string.
  pluck(n, t, vol, off = 0, mute = 0) {
    const c = this.ctx, s = c.createBufferSource(), g = c.createGain(); s.buffer = this.string(n); s.detune.value = off; g.gain.setValueAtTime(vol, t); if (mute) g.gain.setTargetAtTime(0, t + 0.03, 0.05); s.connect(g); g.connect(this.body); s.start(t); s.stop(t + (mute ? 0.4 : 2.5));
  }
  // play: { skill 0 to 10, tune 0 to 1, tone 0 to 1 }, or null when he stops.
  update(play) {
    const c = this.ctx, now = c.currentTime;
    if (!play) { if (this.playing) { this.playing = false; this.rest = now; this.gain.gain.cancelScheduledValues(now); this.gain.gain.setTargetAtTime(0, now, 0.25); } return; }
    if (!this.playing) {
      this.playing = true; if (!this.rest || now - this.rest > 1.2) { this.next = now + 0.15; this.tune = Math.floor(r() * TUNES.length); this.bar = 0; }
      this.gain.gain.cancelScheduledValues(now); this.gain.gain.setTargetAtTime(0.5, now, 0.05);
      this.sour = OPEN.map(() => (r() * 2 - 1));
    }
    if (now < this.next - 0.25) return;
    const t = Math.max(now + 0.03, this.next), k = Math.min(1, play.skill / 7), song = TUNES[this.tune], bar = song[this.bar], ch = CHORDS[bar[0]], beat = 0.74 - 0.16 * k, loose = (1 - k) * 0.11;
    this.body.gain.value = 4 + 5 * (play.tone ?? 0.5);
    const cents = i => this.sour[i] * (1 - play.tune) * 85 + (r() - 0.5) * (1 - k) * 14, slip = 0.2 * (1 - k) ** 1.5, note = (n, at, vol, i) => { const wrong = r() < slip; this.pluck(wrong ? n + (r() < 0.5 ? -1 : 2) : n, at + r() * loose, vol * (0.75 + r() * 0.35), cents(i), !wrong && r() < slip * 1.1); };
    let at = t;
    for (let i = 0; i < 4; i++) {
      if (i % 2 === 0) note(ch[i / 2 % 2], at, 0.5, i / 2 % 2);                                           // the thumb keeps time
      if (k > 0.25) note(ch[2 + (i % 2)] , at + beat / 2, 0.24, 2 + (i % 2));                              // the fingers fill in, once they can
      if (bar[i + 1]) note(bar[i + 1], at + 0.012, 0.42, 3);
      at += beat * (1 + (r() - 0.3) * (1 - k) * 0.34);                                                     // he stops to find the next one
    }
    if (this.bar === song.length - 1) { ch.forEach((n, i) => this.pluck(n, at + i * 0.05, 0.4, cents(i))); at += beat * 3; this.tune = (this.tune + 1 + Math.floor(r() * 2)) % TUNES.length; }
    this.bar = (this.bar + 1) % song.length; this.next = at;
  }
  // One string at a time, pulled up to where it belongs.
  tuning() {
    const c = this.ctx, t = c.currentTime + 0.02, n = OPEN[Math.floor(r() * 4)], s = c.createBufferSource(), g = c.createGain(); this.gain.gain.cancelScheduledValues(t); this.gain.gain.setValueAtTime(0.5, t); g.gain.value = 0.45; s.buffer = this.string(n); s.detune.setValueAtTime(-60 - r() * 60, t); s.detune.linearRampToValueAtTime(r() * 8 - 4, t + 0.8); s.connect(g); g.connect(this.body); s.start(t); s.stop(t + 2.5);
  }
  whistle() {
    const c = this.ctx, notes = [[86, 0.16], [90, 0.2], [88, 0.12], [86, 0.45]].slice(Math.floor(r() * 2)); let t = c.currentTime + 0.02;
    for (const [n, len] of notes) { const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(hz(n) * 0.97, t); o.frequency.exponentialRampToValueAtTime(hz(n), t + 0.05); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.05, t + 0.03); g.gain.setValueAtTime(0.05, t + len - 0.03); g.gain.linearRampToValueAtTime(0.0001, t + len + 0.04); o.connect(g); g.connect(this.air); o.start(t); o.stop(t + len + 0.06); t += len + 0.03; }
  }
}
