// Weather, copied from the pattern in 30 years of Fairbanks records (NOAA, 1991-2020).
import { rng, hash2, noise, clamp, lerp, smooth } from './rng.js';
import { compass } from './shelter.js';

// Averages per month, January to December.
const HIGH = [0, 11, 25, 45, 62, 72, 73, 66, 55, 34, 12, 4];
const LOW = [-17, -11, -3, 22, 39, 50, 53, 48, 36, 18, -4, -13];
const WET_AFTER_WET = [.50, .44, .42, .43, .39, .53, .56, .60, .54, .50, .57, .48];
const WET_AFTER_DRY = [.20, .18, .13, .08, .15, .27, .31, .31, .25, .23, .20, .20];
const DAY_SWING = [7.3, 6.7, 5.5, 3.7, 3.0, 2.9, 2.8, 2.7, 3.0, 3.8, 6.1, 7.0];
const WIND = [2.2, 2.8, 4.4, 5.6, 6.1, 5.4, 4.9, 4.7, 4.5, 3.8, 2.6, 2.1];
const START_DAY_OF_YEAR = 226;      // August 15

const month = doy => Math.floor(((doy % 365) / 365) * 12);
// Blend month averages so the season drifts smoothly from day to day.
function seasonal(table, doy) {
  const m = ((doy % 365) / 365) * 12 - 0.5, i = Math.floor(m);
  return lerp(table[(i + 12) % 12], table[(i + 13) % 12], m - i);
}

// When the sun stands due south at Fairbanks, in summer clock hours. It drifts a little through the year (the equation of time).
const noon = doy => { const b = (doy - 81) / 365 * Math.PI * 2; return 13.85 - (9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b)) / 60; };

export class Weather {
  // first: the day he is set down, counted from August 15.
  constructor(seed, saved, first = 0) {
    this.seed = seed; this.first = first;
    this.days = saved || [];
  }

  day(n) {
    while (this.days.length <= n) this.days.push(this.makeDay(this.days.length));
    return this.days[n];
  }

  makeDay(n) {
    const r = rng(Math.floor(hash2(n, 17, this.seed) * 4294967296));
    const doy = START_DAY_OF_YEAR + n, m = month(doy), prev = this.days[n - 1];
    const wet = r() < (prev && prev.wet ? WET_AFTER_WET[m] : WET_AFTER_DRY[m]);
    let drift = prev ? prev.drift * 0.82 + (r() + r() + r() - 1.5) * 1.6 * DAY_SWING[m] : (r() - 0.5) * 4;
    if (n === this.first || n === this.first + 1) drift = clamp(drift, -5, 2) - 2;          // the first nights sit on the cool side of normal
    const cloudy = wet ? 0.75 + r() * 0.25 : Math.pow(r(), 1.5) * 0.7;
    const spells = [];
    if (wet) {
      const count = 1 + Math.floor(r() * 3);
      for (let i = 0; i < count; i++) {
        // The run starts in the early afternoon, so day one keeps its rain for later.
        const from = n === this.first ? 17 + r() * 6 : r() * 23;
        spells.push({ from, hours: 0.8 + r() * r() * 7, rate: 0.35 + r() * r() * 1.9 });
      }
    }
    return {
      wet, drift, cloudy, spells,
      high: seasonal(HIGH, doy) + drift - (wet ? 5 : 0),
      low: seasonal(LOW, doy) + drift - (1 - cloudy) * 7 + (wet ? 2 : 0),
      wind: seasonal(WIND, doy) * (0.6 + r() * 1.1) + (wet ? 2 : 0),
      from: r() * Math.PI * 2,
    };
  }

  // t is in game minutes since midnight of day one.
  at(t) {
    const n = Math.floor(t / 1440), hour = (t % 1440) / 60;
    const d = this.day(n), next = this.day(n + 1);
    // Coldest about 5 AM, warmest about 4 PM.
    let temp;
    if (hour < 5) temp = lerp(n > 0 ? this.day(n - 1).high : d.high, d.low, smooth(-8, 5, hour));
    else if (hour < 16) temp = lerp(d.low, d.high, smooth(5, 16, hour));
    else temp = lerp(d.high, next.low, smooth(16, 29, hour));

    let rain = 0, coming = 0;
    for (const [day, shift] of [[d, 0], [next, 24]]) for (const s of day.spells) {
      const h = hour - s.from - shift;
      rain = Math.max(rain, s.rate * smooth(0, 0.35, h) * (1 - smooth(s.hours - 0.4, s.hours, h)));
      coming = Math.max(coming, smooth(-3.5, -0.2, h) * (1 - smooth(s.hours, s.hours + 1.5, h)));
    }
    if (n > 0) for (const s of this.day(n - 1).spells) {
      const h = hour + 24 - s.from;
      rain = Math.max(rain, s.rate * (1 - smooth(s.hours - 0.4, s.hours, h)));
      coming = Math.max(coming, 1 - smooth(s.hours, s.hours + 1.5, h));
    }
    const base = lerp(d.cloudy, next.cloudy, smooth(20, 28, hour)) * 0.75;
    const cloud = clamp(Math.max(base * (0.6 + 0.7 * noise(t / 190, 3, this.seed)), coming), 0, 1);
    const calm = 0.55 + 0.6 * smooth(8, 15, hour) * (1 - smooth(18, 23, hour));   // evenings go still
    const gust = 0.55 + 0.9 * noise(t / 6, 8, this.seed);
    const wind = d.wind * calm * gust * (1 + coming * 0.7);
    temp -= rain * 2.5;
    // Below about freezing it falls as snow, with a slushy mix just above it. The same scale for both.
    const cold = smooth(36, 31, temp);
    return { temp, rain: rain * (1 - cold), snow: rain * cold, coming, cloud, wind, from: d.from, fog: this.fog(n, hour, wind, rain) };
  }
  // Fog comes on still mornings, most often after a wet day, and burns off before noon. It has dice of its own, so the rest of the weather is what it always was.
  fog(n, hour, wind, rain) {
    let f = 0;
    if (n > 0 && hour < 13) {
      const d = this.day(n), after = this.day(n - 1).wet, cool = seasonal(LOW, START_DAY_OF_YEAR + n);
      if (hash2(n, 41, this.seed + 9001) < (after ? 0.42 : 0.13) * smooth(-15, 15, cool)) {
        const from = 2.5 + hash2(n, 42, this.seed + 9001) * 2.5, end = 8.5 + hash2(n, 43, this.seed + 9001) * 3 + (d.cloudy > 0.6 ? 1 : 0);
        f = (0.6 + 0.4 * hash2(n, 44, this.seed + 9001)) * smooth(from, from + 1.6, hour) * (1 - smooth(end - 1.5, end, hour));
      }
    }
    return f * (1 - smooth(6, 12, wind)) * (1 - 0.7 * smooth(0.1, 0.8, rain));
  }

  // What the character makes of the sky. Practised eyes see further.
  read(t, skill, far = 1) {
    const now = this.at(t), fall = q => q.rain + (q.snow || 0);
    if (now.snow > 0.05 && now.rain > 0.05) return 'Rain with snow in it. The worst of both, and it soaks everything.';
    if (now.snow > 1.1) return 'Heavy snow. I can’t see the far trees. It’ll be deep by morning if this keeps up.';
    if (now.snow > 0.05) return fall(this.at(t + 90)) > 0.05 ? 'Snow, and no break in the grey.' : 'The flakes are getting smaller. It may stop soon.';
    if (now.rain > 1.1) return 'It’s coming down hard. Best to be under something.';
    if (now.rain > 0.05) {
      const later = this.at(t + 90);
      return fall(later) > 0.05 ? 'Steady rain, and no break in the grey.' : 'The rain is thinning. It may let up soon.';
    }
    const ahead = (60 + skill * 40) * far;
    for (let m = 30; m <= ahead; m += 30) if (fall(this.at(t + m)) > 0.05) {
      if (this.at(t + m).snow > 0.05) return m <= 60 ? 'Low flat cloud, and the air smells of snow. Not long now.' : 'The cloud is thickening from one side. I think there’s snow in it.';
      return m <= 60 ? 'Low dark cloud, and the wind smells of rain. Not long now.' : 'The cloud is building from one side. I think rain is on the way.';
    }
    if (now.fog > 0.35) return this.at(t + 60).fog > 0.3 ? 'Fog, thick as wool. It’ll lift when the sun gets some weight to it.' : 'The fog is thinning. I can see a little farther than before.';
    if (now.cloud < 0.3) {
      if (now.temp < 5) return this.sun(t).up ? 'Hard blue sky. No cloud to hold any heat in, and tonight will be colder still.' : 'Clear and dead still. This is the kind of cold that splits trees.';
      if (this.sun(t).up) return 'Clear sky. It’ll be a cold night with nothing to hold the heat in.';
      const m = this.moon(t);
      return m.light > 0.4 ? 'A big moon, bright enough to throw shadows. The heat is going straight up.' : 'Every star is out. The heat is going straight up.';
    }
    if (now.cloud < 0.65) return 'Broken cloud. Nothing that worries me yet.';
    return now.temp < 28 ? 'Grey from edge to edge. The cloud keeps the worst of the cold off, at least.' : 'Grey from edge to edge, but it looks dry for now.';
  }

  // Telling the time without a clock: where the sun, moon or stars stand, and how much light is left.
  clock(t, skill) {
    const now = this.at(t), cloud = now.fog > 0.5 ? 1 : now.cloud, s = this.sun(t), hour = (t % 1440) / 60, way = az => compass(-Math.sin(az), Math.cos(az));
    if (s.up) {
      const part = hour < 8.5 ? 'Early morning' : hour < 11 ? 'Middle of the morning' : hour < 13 ? 'Getting on for midday' : hour < 15 ? 'About midday' : hour < 17.5 ? 'Middle of the afternoon' : hour < 20 ? 'Late in the afternoon' : 'Evening';
      if (cloud > 0.9) return `No sun to go by, only ${now.fog > 0.5 ? 'fog' : 'grey'}. ${hour < 11 ? 'It feels like morning' : hour < 17.5 ? 'It feels like the middle of the day' : 'It feels like evening'}.`;
      const hands = s.alt * 180 / Math.PI / 10, high = hands < 0.6 ? 'right down on the horizon' : hands < 1.5 ? 'one fist above the horizon' : `${['two', 'three', 'four', 'five'][Math.min(3, Math.round(hands) - 2)]} fists above the horizon`;
      let left = 0; while (left < 1440 && this.sun(t + left).up) left += 10;
      // Practised eyes can tell half hours, once the sun is getting low.
      const words = ['', 'an', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'], step = skill >= 4 && left < 240 ? 2 : 1;
      const h = Math.max(1 / step, Math.round(left / 60 * step) / step), n = Math.floor(h), half = h > n;
      const about = h < 1 ? 'half an hour' : n === 1 ? (half ? 'an hour and a half' : 'an hour') : `${words[Math.min(12, n)]}${half ? ' and a half' : ''} hours`;
      return `${cloud > 0.65 ? 'A bright patch in the cloud shows the sun in the' : 'The sun is in the'} ${way(s.az)}, ${high}. ${part}${hour > 11 ? `, with about ${about} until it sets` : ''}.`;
    }
    if (s.light > 0.15) return `A glow low in the ${way(s.az)}. ${hour > 12 ? 'The sun is not long gone.' : 'The sun will be up soon.'}`;
    if (cloud > 0.75) return 'No moon, no stars. It could be any hour of the night.';
    const m = this.moon(t), when = hour > 12 || hour < 0.7 ? 'early in the night' : hour < 3 ? 'the middle of the night' : 'getting towards dawn';
    const shape = m.full > 0.93 ? 'full moon' : m.full > 0.6 ? 'nearly full moon' : m.full > 0.35 ? 'half moon' : 'thin moon';
    return `${m.alt > 0.02 && m.full > 0.03 ? `A ${shape} in the ${way(m.az)}. ` : 'No moon up. '}By how far the Dipper has swung, it is ${when}.`;
  }

  // The moon keeps its own month. Each run starts at a different point in it.
  moon(t) {
    const days = t / 1440, phase = (days / 29.53 + hash2(5, 5, this.seed)) % 1;          // 0 new, 0.5 full
    const full = (1 - Math.cos(phase * Math.PI * 2)) / 2, hour = (t % 1440) / 60;
    const ha = (hour - noon(START_DAY_OF_YEAR + days)) * Math.PI / 12 - phase * Math.PI * 2, lat = 64.8 * Math.PI / 180;
    const sunLon = (START_DAY_OF_YEAR + days - 80) / 365 * Math.PI * 2, decl = 23.4 * Math.sin(sunLon + phase * Math.PI * 2) * Math.PI / 180;
    const alt = Math.asin(Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(ha));
    const az = Math.atan2(Math.sin(ha), Math.cos(ha) * Math.sin(lat) - Math.tan(decl) * Math.cos(lat));
    return { phase, full, alt, az, light: full * full * smooth(-0.02, 0.2, alt) };
  }

  // The northern lights: level 0 to 1, and hot, how much pink runs along the lower edge. The same night always has the same ones, behind cloud or not.
  // On four clear nights in five there is something, mostly a quiet band. On about one in five a burst or two comes late in the evening or after midnight.
  lights(t) {
    const dark = smooth(-0.1, -0.22, this.sun(t).alt); if (dark < 0.01) return { level: 0, hot: 0 };
    const w = this.at(t), clear = (1 - smooth(0.3, 0.75, w.cloud)) * (1 - 0.8 * w.fog) * (1 - smooth(0, 0.1, w.rain + w.snow)); if (clear < 0.01) return { level: 0, hot: 0 };
    const n = Math.floor((t - 720) / 1440), h = (t - 720) / 60 - n * 24, dice = k => hash2(n, k, this.seed + 4177);          // h counts from noon, so one night is one number
    if (dice(1) < 0.2) return { level: 0, hot: 0 };
    let level = (0.12 + 0.2 * dice(2)) * smooth(6, 9, h) * (1 - smooth(16, 18, h)), hot = 0;
    // A burst: up within a quarter of an hour, running for a while, then slow to fade.
    const bursts = dice(3) < 0.08 ? 2 : dice(3) < 0.32 ? 1 : 0;
    for (let i = 0; i < bursts; i++) {
      const at = 8 + 6.5 * dice(10 + i), long = 0.7 + 1.1 * dice(20 + i), top = 0.55 + 0.45 * dice(30 + i), k = smooth(at, at + 0.25, h) * (1 - smooth(at + long, at + long + 0.8, h));
      if (k * top > level) { level = k * top; hot = smooth(0.7, 0.95, top) * k; }
    }
    return { level: level * dark * clear, hot: hot * dark * clear };
  }

  // Daylight for the date at about 65 degrees north.
  sun(t) {
    const n = Math.floor(t / 1440), hour = (t % 1440) / 60;
    const decl = -23.44 * Math.cos(((START_DAY_OF_YEAR + n + 10) / 365) * Math.PI * 2) * Math.PI / 180;
    const lat = 64.8 * Math.PI / 180, ha = (hour - noon(START_DAY_OF_YEAR + n)) * Math.PI / 12;    // Alaska's clocks put noon near 2 PM
    const sinAlt = Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(ha);
    const alt = Math.asin(sinAlt);
    const az = Math.atan2(Math.sin(ha), Math.cos(ha) * Math.sin(lat) - Math.tan(decl) * Math.cos(lat));
    return { alt, az, up: alt > -0.01, light: smooth(-0.13, 0.12, alt) };
  }
}
