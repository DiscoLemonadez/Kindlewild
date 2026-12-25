"""Paints the leaf sheet for the less cartoony looks: python tools/paint-natural.py <grounded|natural|worn>
Same layout as foliage_early.png, so every model keeps its cards. Needles and leaves are much smaller, and each one has its own shade."""
import math, random, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter
ROOT = Path(__file__).parent.parent / 'assets'; LOOK = sys.argv[1]
CELL, BIG = 512, 1536; K = BIG / CELL
# How far one leaf may differ from the next, how many flat steps the tones fall into (0: none), and how grey it all is.
VARY, STEPS, GREY = {'grounded': (.62, 4, .04), 'natural': (1.0, 0, .06), 'worn': (1.05, 0, .30)}[LOOK]

def tone(ramp, t, r=None, spread=0.12):
    if r: t += r.gauss(0, spread * VARY)
    t = min(1, max(0, t))
    if STEPS: t = round(t * (STEPS - 1)) / (STEPS - 1)
    x = t * (len(ramp) - 1); i = min(len(ramp) - 2, int(x)); f = x - i
    c = [ramp[i][k] * (1 - f) + ramp[i + 1][k] * f for k in range(3)]; g = c[0] * .3 + c[1] * .59 + c[2] * .11
    return tuple(int(v * (1 - GREY) + g * GREY) for v in c)

class Cell:
    def __init__(self, base):
        self.rgb = Image.new('RGB', (BIG, BIG), base); self.a = Image.new('L', (BIG, BIG), 0)
        self.d, self.m = ImageDraw.Draw(self.rgb), ImageDraw.Draw(self.a)
    def poly(self, pts, c):
        pts = [(x * K, y * K) for x, y in pts]; self.d.polygon(pts, fill=c); self.d.line(pts + pts[:1], fill=c, width=4); self.m.polygon(pts, fill=255)
    def line(self, a, b, w, c, cut=True):
        p = [(a[0] * K, a[1] * K), (b[0] * K, b[1] * K)]; self.d.line(p, fill=c, width=int(w * K) + 3)
        if cut: self.m.line(p, fill=255, width=max(1, int(w * K)))
    def leaf(self, x, y, ang, long, wide, c, rib=None):
        co, s = math.cos(ang), math.sin(ang); pts = []
        for t, w in ((0, 0), (.2, .75), (.45, 1), (.72, .7), (1, 0), (.72, -.7), (.45, -1), (.2, -.75)):
            u, v = t * long, w * wide / 2; pts.append((x + u * co - v * s, y + u * s + v * co))
        self.poly(pts, c)
        if rib: self.poly(pts[:5], rib)
    def done(self):
        # Colour bleeds outward under the cut edge, so far-off leaves never get a pale or dark rim.
        rgb, a = self.rgb.resize((CELL, CELL), Image.LANCZOS), self.a.resize((CELL, CELL), Image.LANCZOS)
        rgb.putalpha(a); return rgb

SPRUCE = [(17, 24, 18), (31, 42, 29), (47, 60, 38), (68, 82, 49), (96, 106, 62)]
LEAFG = [(28, 34, 16), (48, 57, 25), (72, 82, 34), (98, 106, 46), (130, 134, 66)]
LEAFD = [(24, 32, 18), (41, 52, 27), (60, 73, 36), (82, 95, 48), (112, 120, 66)]
GOLD = [(66, 44, 16), (106, 74, 24), (146, 106, 36), (176, 136, 52), (196, 162, 80)]
HEATH = [(32, 31, 18), (55, 53, 28), (81, 77, 40), (107, 99, 54), (134, 122, 72)]
GRASS = [(48, 48, 24), (76, 76, 36), (104, 101, 50), (134, 126, 68), (162, 150, 92)]
FERN = [(24, 32, 16), (42, 54, 25), (64, 78, 34), (90, 102, 46), (118, 126, 62)]
MOSS = [(30, 34, 15), (45, 51, 21), (62, 68, 28), (80, 86, 37), (100, 104, 50)]
DRY = [(58, 40, 24), (92, 62, 32), (128, 90, 42), (152, 114, 58), (170, 138, 84)]

def spruce(seed, spread):
    """A bough from above: a stem, side twigs, and short needles all round each twig. Dark inside, paler at the growing tips."""
    r, c = random.Random(seed), Cell(tone(SPRUCE, .25)); mid = 256
    stem = lambda t: (10 + 486 * t, mid + 9 * math.sin(t * 3 + seed)); twigs = []
    for i in range(15):
        t = .02 + i / 15 * .9; long = spread * (.55 + .55 * math.sin(math.pi * min(1, t * 1.15 + .2))) * (1 - .66 * t)
        for s in (-1, 1):
            if r.random() < .05: continue
            q = s * (1.0 - .38 * t) + r.uniform(-.13, .13); a = stem(min(1, t + r.uniform(0, .035))); l = long * r.uniform(.72, 1.14)
            b = (a[0] + math.cos(q) * l, a[1] + math.sin(q) * l); twigs.append((a, b, t, 0))
            for k in range(int(l / 26)):                      # twiglets
                u = (k + 1) * 26 / l; w = q + (1 if k % 2 else -1) * .62; ll = 34 * (1 - u * .6) * r.uniform(.7, 1.2); p = (a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u)
                twigs.append((p, (p[0] + math.cos(w) * ll, p[1] + math.sin(w) * ll), t, u))
    twigs.append((stem(0), stem(1), .3, 0))
    for layer in range(3):
        for a, b, t, u0 in twigs:
            dx, dy = b[0] - a[0], b[1] - a[1]; L = math.hypot(dx, dy) or 1; ang = math.atan2(dy, dx)
            if layer == 0: c.line(a, b, 3.2, (42, 33, 24))
            for i in range(int(L / 2.6) + 1):
                u = i * 2.6 / L; n = (17 if layer == 0 else 13.5) * (1 - .35 * u) * r.uniform(.75, 1.2); s = 1 if i % 2 else -1; q = ang + s * (.85 - .1 * layer) + r.uniform(-.25, .25)
                if layer == 2 and u + u0 * .5 < .45: continue
                x, y = a[0] + dx * u, a[1] + dy * u; shade = (.16, .40, .62)[layer] + .20 * u + .10 * t
                c.leaf(x, y - layer * 1.2, q, n, 3.7, tone(SPRUCE, shade, r, .10))
    return c.done()

def clump(seed, ramp, n, size, R, wood=(58, 44, 32), cx=256, cy=256, c=None, squash=1.0):
    """Leaves on fine twigs, seen from outside: the ones behind are dark, the ones on top catch the light from above."""
    r = random.Random(seed); own = c is None; c = c or Cell(tone(ramp, .3)); ends = []
    for k in range(9):
        a = k * .7 + r.uniform(-.2, .2); d = R * r.uniform(.6, .95); e = (cx + math.cos(a) * d, cy + math.sin(a) * d * squash); c.line((cx, cy + R * .1), e, 2.4 * size / 24, wood); ends.append(e)
    for i in range(n):
        t = i / n; a = r.uniform(0, 6.283); d = R * r.random() ** (.62 + .25 * t) * (1.08 - .14 * t) * (.90 + .06 * math.sin(a * 3 + seed) + .06 * math.sin(a * 7 + seed * 2)); x, y = cx + math.cos(a) * d, cy + math.sin(a) * d * squash
        q = a + r.uniform(-1.1, 1.1); s = size * r.uniform(.7, 1.2); sh = .10 + .55 * t + .16 * (-(y - cy) / R); k = tone(ramp, sh, r, .13)
        c.leaf(x, y, q, s, s * .56, k, tuple(int(v * .87) for v in k))
    return c.done() if own else None

def heath():
    """Bottom left: a twiggy fan from the side. Top right: the same bush from above."""
    r, c = random.Random(61), Cell(tone(HEATH, .3)); x0, base = 150, 508
    stems = []
    for i in range(30):
        a = -math.pi / 2 + r.uniform(-1.05, 1.05); L = r.uniform(110, 218) * (1 - .22 * abs(a + math.pi / 2)); e = (x0 + math.cos(a) * L * .8, base + math.sin(a) * L); c.line((x0 + r.uniform(-14, 14), base), e, 2.0, (62, 46, 34)); stems.append((e, a, L))
    pts = []
    for e, a, L in stems:
        for k in range(26):
            u = r.uniform(.30, 1.02); pts.append((x0 + (e[0] - x0) * u + r.uniform(-13, 13), base + (e[1] - base) * u + r.uniform(-9, 9), a + r.uniform(-1.2, 1.2), u))
    pts.sort(key=lambda p: p[3] + r.uniform(-.3, .3))
    for x, y, q, u in pts:
        if 4 < x < 288: c.leaf(x, y, q, 12.5 * r.uniform(.7, 1.2), 7, tone(HEATH, .02 + .66 * u, r, .12))
    clump(7, HEATH, 620, 14, 98, cx=404, cy=106, c=c); return c.done()

def grass(seed, n, tall):
    r, c = random.Random(seed), Cell(tone(GRASS, .4)); blades = []
    for i in range(n):
        x = 256 + r.gauss(0, 58); a = (x - 256) / 200 + r.gauss(0, .2); L = tall * r.uniform(.5, 1.08) * (1 - .25 * abs(a)); blades.append((r.random(), x, a, L))
    for z, x, a, L in sorted(blades):
        base, w, p, q = 512, r.uniform(3.6, 6.0), [], []; k = r.uniform(.1, .55) * (1 if a > 0 else -1); sh = .12 + .60 * z; N = 7
        at = [(x + math.sin(a + k * (i / N) ** 2) * L * i / N, base - math.cos(a + k * (i / N) ** 2 * 1.5) * L * i / N) for i in range(N + 1)]
        for i in range(N):
            u, v = i / N, (i + 1) / N; c.poly([(at[i][0] - w * (1 - u) / 2, at[i][1]), (at[i][0] + w * (1 - u) / 2, at[i][1]), (at[i + 1][0] + w * (1 - v) / 2, at[i + 1][1]), (at[i + 1][0] - w * (1 - v) / 2, at[i + 1][1])], tone(GRASS, sh - .22 * (1 - u) + .12 * u))
    return c.done()

def fern():
    r, c = random.Random(5), Cell(tone(FERN, .35)); c.line((8, 256), (486, 256), 4, (70, 66, 36))
    for i in range(27):
        t = i / 27; x = 26 + 455 * t; L = 128 * math.sin(math.pi * min(1, .30 + t * .72)) ** .8 * (1 - .25 * t) + 6
        for s in (-1, 1):
            q = s * (1.18 - .3 * t) + r.uniform(-.07, .07); l = L * r.uniform(.86, 1.08); m = max(3, int(l / 7))
            for k in range(m):
                u = k / m; px, py = x + math.cos(q) * l * u, 256 + math.sin(q) * l * u
                for w in (-1, 1): c.leaf(px, py, q + w * .85, 15 * (1 - u * .72) + 3, 6.5, tone(FERN, .30 + .28 * u + (.10 if s < 0 else -.02) + .1 * w, r, .07))
    return c.done()

def moss():
    """A mat of moss and old leaves: thousands of small bits, thinning out to a torn edge."""
    r, c = random.Random(9), Cell(tone(MOSS, .4))
    for i in range(7600):
        a, d = r.uniform(0, 6.283), math.sqrt(r.random()); R = 214 * (.88 + .07 * math.sin(a * 3 + 1) + .06 * math.sin(a * 8)) * d; x, y = 256 + math.cos(a) * R, 256 + math.sin(a) * R
        if d > .86 and r.random() < .55: continue
        c.leaf(x, y, r.uniform(0, 6.283), r.uniform(10, 22), r.uniform(4, 9), tone(MOSS, .10 + .62 * i / 7600 - .10 * d, r, .13))
    return c.done()

def litter():
    r, c = random.Random(12), Cell(tone(DRY, .5))
    for i in range(110): c.leaf(256 + r.uniform(-215, 215), 256 + r.uniform(-215, 215), r.uniform(0, 6.28), r.uniform(15, 25), 12, (k := tone(DRY, r.uniform(.15, .95))), tuple(int(v * .85) for v in k))
    return c.done()

def bark():
    """Spruce bark: small flaking scales, longer than wide, grey-brown with darker gaps. Tiles both ways."""
    import numpy as np
    r = np.random.default_rng(4); S = 512; nx, ny = 26, 12; cx = (np.arange(nx)[None, :] + r.uniform(.05, .95, (ny, nx)) + (np.arange(ny)[:, None] % 2) * .5) / nx; cy = (np.arange(ny)[:, None] + r.uniform(.05, .95, (ny, nx))) / ny; val = r.uniform(0, 1, (ny, nx))
    def waves(n, seed):
        q = np.random.default_rng(seed); y, x = np.mgrid[0:S, 0:S] / S * 2 * np.pi; o = np.zeros((S, S), np.float32)
        for _ in range(n): a, b = q.integers(-9, 10), q.integers(-5, 6); o += np.sin(a * x + b * y + q.uniform(0, 6.3)) / n ** .5
        return o
    y, x = np.mgrid[0:S, 0:S].astype(np.float32) / S; x = x + waves(14, 1) * .010; y = y + waves(14, 2) * .008; d1 = np.full((S, S), 9, np.float32); d2 = d1.copy(); v = d1 * 0
    for px, py, pv in zip(cx.ravel() % 1, cy.ravel() % 1, val.ravel()):
        dx = np.abs(x - px) % 1; dx = np.minimum(dx, 1 - dx) * nx; dy = np.abs(y - py) % 1; dy = np.minimum(dy, 1 - dy) * ny; d = np.hypot(dx, dy); m = d < d1; d2 = np.where(m, d1, np.minimum(d2, d)); v = np.where(m, pv, v); d1 = np.where(m, d, d1)
    gap = np.clip((d2 - d1) / .22, 0, 1); fib = np.repeat(r.normal(0, 1, (S // 8, S)), 8, 0); L = (.38 + .34 * v) * (.62 + .38 * gap) + fib * .05 + waves(20, 3) * .05 - .10 * np.clip(d1 - .5, 0, 1)
    L = np.clip(L, 0, 1)[..., None]; c = np.array([52, 42, 33]) * (1 - L) + np.array([142, 124, 104]) * L; Image.fromarray(np.uint8(np.clip(c, 0, 255))).save(ROOT / 'natural' / 'bark_spruce.jpg', quality=90)
if LOOK == 'natural': bark()
old = Image.open(ROOT / 'foliage_early.png').convert('RGBA'); new = old.copy()
cells = {(0, 0): spruce(1, 205), (1, 0): spruce(2, 190), (2, 0): spruce(3, 175), (3, 0): spruce(4, 215), (0, 1): clump(1, GOLD, 520, 25, 205), (1, 1): clump(2, LEAFG, 520, 25, 205), (2, 1): clump(3, LEAFD, 640, 23, 210), (3, 1): clump(4, LEAFD, 560, 26, 210), (0, 2): fern(), (2, 2): grass(3, 95, 400), (3, 2): grass(8, 80, 285), (0, 3): heath(), (2, 3): litter()}
cells[(1, 3)] = moss()
for (x, y), im in cells.items(): new.paste(im, (x * CELL, y * CELL))
new.save(ROOT / f'foliage_{LOOK}.png')
