// Very light music, played live: a soft chord that swells and fades, a few quiet notes over it, and long rests.
// It follows the day: warmer in daylight, lower and barer in the dark. No two stretches are the same.
const DAY = [[50, 57, 64, 66], [47, 54, 62, 64], [43, 50, 59, 66], [45, 52, 59, 64]];
const NIGHT = [[47, 54, 57, 62], [43, 50, 57, 59], [40, 47, 54, 59], [45, 52, 57, 64]];
const TUNE = [62, 64, 66, 69, 71, 74, 76, 78, 81];           // five notes to the octave, so nothing clashes
const LEVEL = 0.5;                                            // well under the wind and birds
const hz = n => 440 * 2 ** ((n - 69) / 12);

export class Music {
  constructor(ctx, out, on) {
    this.ctx = ctx; this.on = on;
    this.gain = ctx.createGain(); this.gain.gain.value = on ? LEVEL : 0; this.gain.connect(out);
    this.dry = ctx.createGain(); this.dry.gain.value = 0.55; this.dry.connect(this.gain);
    this.room = ctx.createConvolver(); this.room.buffer = echo(ctx, 4.5); this.wet = ctx.createGain(); this.wet.gain.value = 0.9; this.room.connect(this.wet); this.wet.connect(this.gain);
    this.next = ctx.currentTime + 3; this.left = 9; this.step = 0; this.at = 4;
  }
  set(on) { this.on = on; this.gain.gain.setTargetAtTime(on ? LEVEL : 0, this.ctx.currentTime, on ? 1.2 : 0.4); if (on) { this.next = Math.min(this.next, this.ctx.currentTime + 1.5); } }

  // Call every frame. Each turn writes the next ten seconds or so.
  update(dark) {
    const now = this.ctx.currentTime;
    if (!this.on || now < this.next - 0.3) return;
    const t = Math.max(now + 0.05, this.next), len = 9 + Math.random() * 4, chord = (dark ? NIGHT : DAY)[this.step++ % 4];
    chord.forEach((n, i) => this.pad(n, t + i * 0.35, len + 3, 0.011 - i * 0.0015));
    // The tune moves by small steps, and sometimes says nothing.
    for (let k = 0, at = t + 1.5 + Math.random() * 2, n = Math.random() < 0.2 ? 0 : 1 + Math.floor(Math.random() * (dark ? 2 : 4)); k < n; k++) {
      this.at = Math.max(0, Math.min(TUNE.length - 1, this.at + [-2, -1, -1, 1, 1, 2][Math.floor(Math.random() * 6)]));
      this.key(TUNE[this.at] - (dark ? 12 : 0), at, 0.018 + Math.random() * 0.01);
      at += 1.1 + Math.random() * 1.7;
    }
    this.next = t + len;
    if (--this.left <= 0) { this.left = 7 + Math.floor(Math.random() * 5); this.next += 35 + Math.random() * 50; }     // then only the forest for a while
  }
  send(node) { node.connect(this.dry); node.connect(this.room); }
  pad(n, t, len, vol) {
    const c = this.ctx, g = c.createGain(), f = c.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 0.3; f.frequency.setValueAtTime(260, t); f.frequency.linearRampToValueAtTime(720, t + len * 0.45); f.frequency.linearRampToValueAtTime(240, t + len);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + len * 0.4); g.gain.linearRampToValueAtTime(0, t + len);
    for (const off of [-4, 3]) { const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = hz(n); o.detune.value = off; o.connect(f); o.start(t); o.stop(t + len + 0.1); }
    f.connect(g); this.send(g);
  }
  // A felted piano: a soft start, and the high part of the sound dies first.
  key(n, t, vol) {
    const c = this.ctx, g = c.createGain(); g.gain.value = 1;
    for (const [m, v, d] of [[1, 1, 3.6], [2.001, 0.28, 1.9], [3.004, 0.09, 1.0], [4.01, 0.03, 0.6]]) {
      const o = c.createOscillator(), e = c.createGain(); o.frequency.value = hz(n) * m;
      e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(vol * v, t + 0.03); e.gain.setTargetAtTime(0, t + 0.03, d / 3); o.connect(e); e.connect(g); o.start(t); o.stop(t + d * 2.2);
    }
    this.send(g);
  }
}

// The sound of a wide, soft space: noise that dies away and loses its brightness.
export function echo(ctx, len) {
  const n = Math.floor(len * ctx.sampleRate), b = ctx.createBuffer(2, n, ctx.sampleRate); let sum = 0;
  for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let low = 0; for (let i = 0; i < n; i++) { const u = i / n; low += (Math.random() * 2 - 1 - low) * (0.35 * (1 - u) ** 2 + 0.03); d[i] = low * (1 - u) ** 3 * Math.min(1, i / (0.03 * ctx.sampleRate)); sum += d[i] * d[i]; } }
  const k = 1 / Math.sqrt(sum / 2); for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < n; i++) d[i] *= k; }
  return b;
}
