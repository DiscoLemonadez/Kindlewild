"""Paints the leaf cells of assets/foliage_early.png: python tools/paint-leaves.py
Each cell is one card: spruce sprays grow from the left edge, bushes from the bottom. Three flat tones each, real leaf shapes.
Cells that are not listed here (flower, grass, moss, fallen leaves, bare twig) are left as they are."""
import math, random, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

FILE = Path(__file__).parent.parent / 'assets' / 'foliage_early.png'
CELL, BIG = 512, 1536
K = BIG / CELL


class Cell:
    """Colour and shape are drawn apart, so the cut edge never shows a dark or pale rim."""
    def __init__(self, base):
        self.rgb = Image.new('RGB', (BIG, BIG), base)
        self.a = Image.new('L', (BIG, BIG), 0)
        self.d, self.m = ImageDraw.Draw(self.rgb), ImageDraw.Draw(self.a)

    def poly(self, pts, tone, grow=0):
        pts = [(x * K, y * K) for x, y in pts]
        self.d.polygon(pts, fill=tone, outline=tone)
        self.d.line(pts + pts[:1], fill=tone, width=8)          # colour runs a little past the shape
        self.m.polygon(pts, fill=255)

    def stroke(self, a, b, w, tone):
        p = [(a[0] * K, a[1] * K), (b[0] * K, b[1] * K)]
        self.d.line(p, fill=tone, width=int(w * K) + 6)
        self.m.line(p, fill=255, width=max(1, int(w * K)))

    def leaf(self, x, y, ang, long, wide, tone):
        c, s, pts = math.cos(ang), math.sin(ang), []
        for t, w in ((0, 0), (.22, .8), (.45, 1), (.72, .72), (1, 0), (.72, -.72), (.45, -1), (.22, -.8)):
            u, v = t * long, w * wide / 2
            pts.append((x + u * c - v * s, y + u * s + v * c))
        self.poly(pts, tone)

    def done(self):
        out = self.rgb.resize((CELL, CELL), Image.LANCZOS)
        out.putalpha(self.a.resize((CELL, CELL), Image.LANCZOS))
        return out


def needles(c, r, a, b, long, tone, step=5.0):
    """A twig from a to b, thick with needles that lean towards its tip."""
    dx, dy = b[0] - a[0], b[1] - a[1]
    L = math.hypot(dx, dy); ang = math.atan2(dy, dx)
    for i in range(int(L / step) + 1):
        t = i * step / L
        x, y = a[0] + dx * t, a[1] + dy * t
        n = long * (1 - 0.55 * t ** 2) * (0.85 + r.random() * 0.3)
        for s in (-1, 1):
            q = ang + s * (0.72 - 0.35 * t) + r.uniform(-.08, .08)
            c.leaf(x, y, q, n, 6.5, tone)
    c.leaf(b[0] - dx / L * 6, b[1] - dy / L * 6, ang, long * 0.7, 7, tone)


def spruce(seed, spread, tones):
    """A bough seen from above: one stem, side twigs swept towards the tip, each hanging a little."""
    r, c = random.Random(seed), Cell(tones[0])
    mid, tip = 250, 496
    stem = lambda t: (14 + (tip - 14) * t, mid + 10 * math.sin(t * 2.6 + seed))
    twigs = []
    for i in range(11):
        t = 0.03 + i / 11 * 0.86
        long = spread * (0.62 + 0.55 * math.sin(math.pi * min(1, t * 1.25 + 0.16))) * (1 - 0.62 * t)
        for s in (-1, 1):
            q = s * (0.95 - 0.35 * t) + r.uniform(-.09, .09)
            a = stem(min(1, t + (0.035 if s > 0 else 0)))
            l = long * r.uniform(.86, 1.12)
            b = (a[0] + math.cos(q) * l, a[1] + math.sin(q) * l + 8)
            twigs.append((a, b, t))
    for a, b, t in twigs: needles(c, r, a, b, 40, tones[0])
    for a, b, t in twigs:
        m = (a[0] + (b[0] - a[0]) * .18, a[1] + (b[1] - a[1]) * .18 - 3)
        needles(c, r, m, (b[0] - 2, b[1] - 4), 27, tones[1], 6)
    for a, b, t in twigs:                                          # new growth at the tips
        m = (a[0] + (b[0] - a[0]) * .6, a[1] + (b[1] - a[1]) * .6 - 5)
        needles(c, r, m, (b[0] - 3, b[1] - 6), 17, tones[2], 6.5)
    needles(c, r, stem(0), stem(1), 34, tones[1], 6)
    needles(c, r, stem(.55), stem(1), 22, tones[2], 6)
    return c.done()


def crown(seed, count, size, wide, tones, twig, ragged=1.0):
    """A bunch of small separate leaves, darker behind and lighter on top, with sky between them at the rim."""
    r, c = random.Random(seed), Cell(tones[0])
    blobs = [(256 + 105 * math.cos(a) * r.uniform(.8, 1.15), 262 + 95 * math.sin(a) * r.uniform(.8, 1.15), r.uniform(70, 104)) for a in (k * 1.2566 + seed for k in range(5))] + [(256, 256, 118)]
    for x, y, R in blobs: c.stroke((256, 330), (x, y), 4, twig)
    for layer, tone in enumerate(tones):
        for i in range(count):
            x, y, R = blobs[i % len(blobs)]
            k = (1.05, .92, .74)[layer]
            a, d = r.uniform(0, 6.283), R * k * math.sqrt(r.random()) * ragged
            px, py = x + math.cos(a) * d, y + math.sin(a) * d - layer * 13
            q = math.atan2(py - 256, px - 256) + r.uniform(-1.1, 1.1)
            l = size * r.uniform(.8, 1.2)
            px, py = min(470, max(42, px)), min(470, max(42, py))
            c.leaf(px - math.cos(q) * l / 2, py - math.sin(q) * l / 2, q, l, l * wide, tone)
    return c.done()


def heath(seed, tones, twig):
    """A low bush from the side: many thin stems fanning up from the ground, small leaves all along them."""
    r, c, stems = random.Random(seed), Cell(tones[0]), []
    for i in range(19):
        k = (i + .5) / 19 * 2 - 1
        q = -math.pi / 2 + k * 1.12 + r.uniform(-.07, .07)
        l = (400 - 150 * k * k) * r.uniform(.78, 1.04)
        stems.append((256 + k * 78, 506, q, l, k))
    r.shuffle(stems)
    for layer, tone in enumerate(tones):
        for x, y, q, l, k in stems:
            bx, by = x + math.cos(q) * l, y + math.sin(q) * l
            if layer == 0: c.stroke((x, y), (bx, by), 5, twig)
            for j in range(15 if layer == 0 else 10):
                t = (.12 + .88 * j / 14) if layer == 0 else (.4, .62)[layer - 1] + (.6, .38)[layer - 1] * j / 9
                s = 1 if j % 2 else -1
                a = q + s * r.uniform(.5, 1.05)
                n = (38, 34, 29)[layer] * r.uniform(.8, 1.15)
                px, py = x + (bx - x) * t + r.uniform(-8, 8), y + (by - y) * t + r.uniform(-8, 8)
                ex = px + math.cos(a) * n
                if 8 < ex < 504 and 8 < px < 504: c.leaf(px, py, a, n, n * .5, tone)
    return c.done()


def bush(seed, tones, twig):
    """Two pictures in one cell: the bush from the side, bottom left, and its leafy top seen from above, top right."""
    cell = Image.new('RGBA', (CELL, CELL), (*tones[0], 0))
    cell.paste(heath(seed, tones, twig).resize((300, 300), Image.LANCZOS), (0, 212))
    top = crown(seed, 80, 46, .55, tones, twig).crop((36, 36, 476, 476)).resize((212, 212), Image.LANCZOS)
    cell.paste(top, (300, 0))
    return cell


def fern(seed, tones):
    r, c = random.Random(seed), Cell(tones[0])
    for layer in range(3):
        for i in range(24):
            t = i / 24
            x, w = 20 + 470 * t, 150 * (1 - t) ** .8 * min(1, .45 + t * 4)
            for s in (-1, 1):
                q = s * (1.25 - .35 * t)
                k = (1, .8, .5)[layer]
                c.leaf(x, 256 + s * 2, q, w * k + 10, (22, 14, 8)[layer], tones[layer])
    return c.done()


def main():
    sheet = Image.open(FILE).convert('RGBA')
    pine = ((31, 50, 40), (47, 73, 50), (76, 101, 62))
    cells = {
        0: spruce(1, 215, pine), 1: spruce(2, 200, pine), 2: spruce(3, 185, pine), 3: spruce(5, 235, pine),
        4: crown(11, 74, 40, .72, ((150, 98, 40), (182, 126, 50), (207, 158, 72)), (112, 92, 74)),
        5: crown(12, 74, 40, .72, ((64, 84, 40), (90, 111, 50), (124, 142, 68)), (112, 92, 74)),
        6: crown(13, 60, 46, .6, ((44, 64, 40), (63, 88, 48), (91, 115, 62)), (70, 56, 40)),
        7: crown(14, 58, 54, .66, ((46, 66, 39), (66, 91, 47), (95, 120, 61)), (70, 56, 40)),
        8: fern(15, ((56, 80, 40), (76, 104, 50), (104, 131, 64))),
        12: bush(16, ((64, 66, 42), (92, 92, 54), (126, 121, 72)), (78, 58, 42)),
    }
    for i, im in cells.items(): sheet.paste(im, (i % 4 * CELL, i // 4 * CELL))
    sheet.save(FILE)
    if len(sys.argv) > 1:
        back = Image.new('RGBA', sheet.size, (120, 128, 134, 255)); back.alpha_composite(sheet); back.convert('RGB').resize((1024, 1024)).save(sys.argv[1])


main()
