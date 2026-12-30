"""Shapes the five people and each layer they wear: python tools/shape-man.py [builder hunter forager fisher crafter]   writes art/builder.glb and art/person_<name>.glb
Needs numpy, scipy, scikit-image and fast-simplification. Run tools/pack-models.mjs afterwards.

Every garment is its own closed shape, written as a distance field (metres, z up, facing +y, his right hand at +x), so a coat hangs like a coat and
long underwear fits like long underwear. Arms are modelled held out from the body and then lowered, so a sleeve never grows into the side of the coat.
Joint names and the way they turn are what src/person.js poses, so keep them."""
import os, json, struct
import numpy as np
from scipy.interpolate import PchipInterpolator
from skimage.measure import marching_cubes
from fast_simplification import simplify

V3 = lambda *a: np.array(a, float)
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
bump = lambda x, at, wide: np.exp(-((x - at) / wide) ** 2)

# ---- joints at rest, standing 1.88 m
JOINTS = dict(hips=(0, 0, .97), torso=(0, 0, 1.065), head=(0, .006, 1.625), upper_arm_R=(.184, -.010, 1.466), forearm_R=(.232, -.020, 1.150), hand_R=(.250, .012, .874),
              thigh_R=(.098, 0, .94), shin_R=(.102, .006, .500), foot_R=(.104, -.012, .095))
for n in list(JOINTS):
    if n.endswith('_R'): JOINTS[n[:-1] + 'L'] = (-JOINTS[n][0], *JOINTS[n][1:])
PARENT = dict(hips='builder', torso='hips', head='torso', upper_arm_R='torso', upper_arm_L='torso', forearm_R='upper_arm_R', forearm_L='upper_arm_L', hand_R='forearm_R', hand_L='forearm_L',
              thigh_R='hips', thigh_L='hips', shin_R='thigh_R', shin_L='thigh_L', foot_R='shin_R', foot_L='shin_L')
ORDER = ['hips', 'torso', 'head'] + [a + s for a in ('upper_arm', 'forearm', 'hand', 'thigh', 'shin', 'foot') for s in ('_R', '_L')]
IX = {n: i for i, n in enumerate(ORDER)}
SHOULDER, ELBOW, WRIST = (V3(*JOINTS[n]) for n in ('upper_arm_R', 'forearm_R', 'hand_R'))
OUT = np.radians(42)                                                    # how far the arms are held out while modelling
SPIN = np.array([[np.cos(OUT), 0, -np.sin(OUT)], [0, 1, 0], [np.sin(OUT), 0, np.cos(OUT)]])
lower = lambda q: (q - SHOULDER) @ SPIN + SHOULDER                       # from held out to hanging down, right side

# ---- building blocks
mirror = lambda p: np.concatenate([np.abs(p[..., :1]), p[..., 1:]], -1)
def join(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
def cone(p, a, b, r1, r2):
    a, b = V3(*a), V3(*b); d = b - a; t = np.clip(((p - a) @ d) / (d @ d), 0, 1); return np.linalg.norm(p - a - t[..., None] * d, axis=-1) - (r1 + (r2 - r1) * t)
def limb(p, P, R, k=.03):
    f = cone(p, P[0], P[1], R[0], R[1])
    for i in range(1, len(P) - 1): f = join(f, cone(p, P[i], P[i + 1], R[i], R[i + 1]), k)
    return f
def ball(p, c, r): q = (p - V3(*c)) / V3(*r); n = np.linalg.norm(q, axis=-1); return n * (n - 1) / np.maximum(np.linalg.norm(q / V3(*r), axis=-1), 1e-6)
def box(p, c, h, r): q = np.abs(p - V3(*c)) - (V3(*h) - r); return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - r
def barrel(p, rows, e=2.3, r=.012):
    """A stack of rounded ovals. Each row: height, half width, half depth, centre y."""
    Z, A, B, C = np.array(rows, float).T; z = np.clip(p[..., 2], Z[0], Z[-1]); a, b, c = (PchipInterpolator(Z, v)(z) for v in (A, B, C))
    s = ((np.abs(p[..., 0]) / a) ** e + (np.abs(p[..., 1] - c) / b) ** e) ** (1 / e); f = (s - 1) * np.minimum(a, b); h = np.maximum(Z[0] - p[..., 2], p[..., 2] - Z[-1])
    q = np.stack([f + r, h + r], -1); return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - r

class Man:
    def __init__(s, c=None):
        s.c = c or {}
        s.top = dict(
            jacket=dict(body=[(.825, .195, .143, -.004), (.92, .193, .143, -.004), (1.06, .176, .133, .008), (1.18, .178, .134, .010), (1.32, .194, .141, .006), (1.42, .186, .130, -.008), (1.49, .130, .100, -.018), (1.545, .080, .076, -.012)],
                        arm=[.066, .063, .057, .056, .047], shoulder=.060, cuff=.890, cloth=1.0, over=.024),
            sweater=dict(body=[(.880, .177, .130, -.004), (.905, .178, .131, -.004), (.945, .183, .137, -.004), (1.06, .169, .128, .008), (1.18, .169, .127, .010), (1.32, .184, .133, .006), (1.42, .177, .122, -.008), (1.49, .124, .094, -.018), (1.545, .074, .070, -.012)],
                        arm=[.060, .056, .050, .049, .038], shoulder=.054, cuff=.890, cloth=.7, over=.016),
            shirt=dict(body=[(.830, .184, .133, -.004), (.92, .182, .134, -.004), (1.06, .165, .124, .008), (1.18, .165, .123, .010), (1.32, .180, .130, .006), (1.42, .174, .119, -.008), (1.49, .121, .091, -.018), (1.545, .072, .068, -.012)],
                        arm=[.058, .053, .047, .047, .037], shoulder=.052, cuff=.886, cloth=1.0, over=.016),
            under=dict(body=[(.86, .166, .118, -.006), (.95, .167, .122, -.008), (1.06, .152, .113, .008), (1.16, .152, .113, .010), (1.32, .171, .123, .006), (1.42, .167, .113, -.008), (1.49, .116, .087, -.018), (1.545, .068, .065, -.012)],
                        arm=[.054, .048, .041, .043, .031], shoulder=.048, cuff=.884, cloth=.45, over=.0))
    # ---- clothes
    def fit(s):
        c = s.c; W = c.get('wide', 1); D = c.get('deep', 1); hip = c.get('hip', 1); bel = c.get('belly', 0); bust = c.get('bust', 0); sh = c.get('shoulder', 1); A = c.get('arm', 1)
        for w in s.top.values():
            rows = []
            for z, a, b, y in w['body']:
                k = W * (1 + (hip - 1) * float(bump(z, .90, .14))) * (1 + (sh - 1) * float(ss(1.2, 1.42, z)))
                f = bel * float(bump(z, 1.10, .13)) + bust * float(bump(z, 1.31, .07)); rows.append((z, a * k + bel * .6 * float(bump(z, 1.08, .14)), b * D + f * .5, y + f * .5))
            w['body'] = rows; w['arm'] = [r * A for r in w['arm']]; w['shoulder'] *= A
        return s
    def trunk(s, p, w):
        q = mirror(p); r = w['shoulder']; f = barrel(p, w['body'])
        f = join(f, np.maximum(s.seat(p) - w['over'], p[..., 2] - 1.02), .03)      # every top hangs clear of the trousers under it
        return join(f, limb(q, [(.0, -.018, 1.532), (.070, -.016, 1.520), tuple(SHOULDER - V3(.014, 0, .004))], [r - .004, r - .006, r - .002], .03), .05)
    def sleeve(s, q, w):                                                   # q hangs down, right side
        a, b, c, d, e = w['arm']; S, E, W = SHOULDER, ELBOW, WRIST; end = W + V3(.001, .001, w['cuff'] - W[2])
        f = limb(q, [S, S + (E - S) * .5, E, E + (W - E) * .4, end], [a, b, c, d, e], .03); x, y, z = q[..., 0], q[..., 1], q[..., 2]
        # cloth gathers inside the elbow and above the cuff
        k = w['cloth']; f = f - k * .0030 * np.sin((z - y * .9) * 74) * bump(z, 1.15, .07) * ss(-.02, .05, y) - k * .0024 * np.sin((z + y * .6) * 66 + 1) * bump(z, .985, .055) * ss(-.05, .03, y)
        return np.maximum(f, w['cuff'] - z)
    def top_of(s, name):
        w = s.top[name]
        def f(p):
            q = mirror(p); x, y, z = p[..., 0], p[..., 1], p[..., 2]; t = s.trunk(p, w)
            # folds pulled from the armpits, and long soft ones down to the hem
            k = w['cloth']; a = np.arctan2(p[..., 0], p[..., 1]); hem = w['body'][0][0]
            t = t - k * .0065 * np.sin(a * 5 + 1.1 * np.sin(z * 7 + a)) * (1 - ss(hem + .05, hem + .30, z)) - k * .0045 * np.sin((z * .85 + q[..., 0]) * 52) * bump(z, 1.29, .08) * ss(.06, .14, q[..., 0]) - k * .0040 * np.sin(z * 50 + 2.0 * np.sin(x * 8 + 1)) * bump(z, 1.06, .07) * ss(.05, .15, q[..., 0])
            f = join(t, s.sleeve(lower(q), w), .035)
            if name == 'jacket':                                           # a collar that stands up a little and falls open
                c = np.maximum(np.abs(cone(p, (0, -.014, 1.52), (0, .002, 1.66), .082, .083)) - .007, np.maximum(z - 1.628 - .012 * (y < 0) + .25 * np.maximum(0, y - .02), 1.53 - z)); c = np.maximum(c, .026 - q[..., 0] - 9 * (y < 0)); f = join(f, c, .012)
            if name == 'shirt': f = join(f, np.maximum(np.abs(cone(p, (0, -.014, 1.52), (0, .002, 1.66), .069, .069)) - .006, np.maximum(z - 1.612 + .5 * np.maximum(0, y - .01), 1.53 - z)), .012)
            if name in ('sweater', 'under'): r = .070 if name == 'sweater' else .063; f = join(f, np.maximum(np.abs(cone(p, (0, -.014, 1.52), (0, .002, 1.66), r, r)) - .008, np.maximum(z - 1.598 + .3 * np.maximum(0, y), 1.53 - z)), .010)
            return np.maximum(f, w['body'][0][0] - z) if name != 'under' else join(f, s.legs(p, 0), .02)
        return f
    def seat(s, p): return join(barrel(p, [(.80, .100, .080, -.01), (.86, .158, .110, -.006), (.94, .164, .118, -.006), (1.03, .154, .112, -.002)], 2.2, .02), ball(mirror(p), (.070, -.048, .915), (.076, .068, .088)), .04)
    def legs(s, p, loose):
        q = mirror(p); z = p[..., 2]; y = p[..., 1]; o = .011 * loose
        f = limb(q, [(.092, -.006, .90), (.099, .002, .70), (.102, .008, .50), (.104, -.010, .34), (.104, -.014, .085 if loose else .10)], [r * s.c.get('leg', 1) for r in (.083 + o, .071 + o, .056 + o * 1.35, .053 + o * 1.45, .037 + o * 2.6)], .05)
        f = join(f, s.seat(p), .035)
        k = .5 + .5 * loose; f = f - k * .0028 * np.sin((z + y * .8) * 58) * bump(z, .50, .07) * ss(.03, -.03, y) - k * .0026 * np.sin((z - y * .5) * 62 + 2) * bump(z, .17, .06) - k * .0040 * np.sin((z * .8 + q[..., 0]) * 52) * bump(z, .85, .06) * ss(.0, .06, y)
        return np.maximum(f, (.062 + .10 * np.maximum(0, -y - .02) * -1 + .12 * np.maximum(0, y) if loose else .085) - z)      # trousers break over the boot and reach lower at the heel
    def pants(s, p): return np.maximum(s.legs(p, 1), p[..., 2] - 1.0)
    def foot(s, p, boot):
        q = mirror(p); z = p[..., 2]; o = .010 if boot else 0; turn = .10; c, n = np.cos(turn), np.sin(turn); m = V3(.104, -.012, 0); d = q - m; q = np.stack([d[..., 0] * c - d[..., 1] * n, d[..., 0] * n + d[..., 1] * c, z], -1)      # toes a little out
        f = limb(q, [(0, 0, .20 if boot else .24), (0, -.002, .095)], [.052 + o * .4, .046 + o * .6], .02); f = join(f, ball(q, (0, -.040, .048), (.036 + o, .044 + o, .050)), .03)
        f = join(f, cone(q, (0, .020, .070), (.004, .120, .040), .040 + o * .7, .030 + o * .6), .04); f = join(f, ball(q, (.004, .128, .034 + o * .4), (.046 + o * .6, .066 + o, .032 + o)), .03)
        if boot: f = np.minimum(f, box(q, (.002, .052, .014), (.051, .152, .014), .012)); f = np.maximum(f, z - .235)
        else: f = np.maximum(f, z - .20)
        return np.maximum(f, .001 - z)
    def hand(s, q):                                                       # q hangs down, right side. The palm faces his leg
        d = q - WRIST
        f = join(cone(d, (0, 0, .05), (0, .001, -.02), .027, .026), box(d, (.002, .006, -.062), (.0165, .041, .046), .015), .025)
        for i in range(4):
            Y = .037 - .0215 * i; l = [.92, 1.02, .97, .78][i]; f = join(f, limb(d, [(.004, Y, -.098), (-.002, Y + .001, -.098 - .040 * l), (-.019, Y + .003, -.098 - .070 * l)], [.0112, .0102, .0088], .006), .006)
        return join(f, limb(d, [(.0, .034, -.034), (-.008, .058, -.072), (-.012, .060, -.104)], [.017, .0135, .0105], .01), .014)
    # ---- head
    def skull(s, p):
        k = s.c.get('jaw', 1); f = ball(p, (0, -.010, 1.788), (.0765, .097, .098)); f = join(f, ball(p, (0, .026, 1.722), (.0600 * k, .070, .080)), .035); f = join(f, ball(p, (0, .066 + .002 * k, 1.668 + .012 * (1 - k) * 5 * .4), (.030 * k, .030 * k, .026)), .03); return f
    def face(s, p):
        q = mirror(p); f = join(s.skull(p), cone(p, (0, -.014, 1.50), (0, -.006, 1.70), .053 * s.c.get('neck', 1), .057 * s.c.get('neck', 1)), .025)
        f = join(f, limb(q, [(0, .096, 1.760), (0, .112, 1.727)], [.0095 * s.c.get('nose', 1), .0145 * s.c.get('nose', 1)], .01), .012)
        f = join(f, limb(q, [(.006, .092, 1.785), (.045, .072, 1.788)], [.011 - .005 * bool(s.c.get('soft')), .009 - .004 * bool(s.c.get('soft'))]), .014); f = -join(-f, ball(q, (.032, .102, 1.766), (.017, .017 - .005 * bool(s.c.get('soft')), .012)), .010); f = join(f, ball(q, (.046, .066, 1.735), (.022, .022, .016)), .02); f = join(f, ball(q, (0, .090, 1.697), (.020, .014, .008)), .008)
        if s.c.get('soft'): f = join(f, ball(q, (.026, .062, 1.712), (.032, .032, .036)), .022); f = join(f, limb(q, [(0, .080, 1.690), (.016, .076, 1.692)], [.0125, .008]), .008)
        return join(f, ball(q, (.078, -.006, 1.750), (.009, .021, .031) if not s.c.get('soft') else (.007, .018, .026)), .008)
    def beard(s, p):
        q = mirror(p); x, y, z = q[..., 0], p[..., 1], p[..., 2]; base = join(s.skull(p), cone(p, (0, -.014, 1.50), (0, -.006, 1.70), .053, .057), .02); f = base - .008 - (.008 * bump(z, 1.665, .03) * ss(.0, .05, y))
        f = f - .0014 * np.sin(p[..., 0] * 120 + 2 * np.sin(z * 40))
        edge = 1.708 + .055 * ss(.030, .004, y); f = np.maximum(f, z - edge); f = np.maximum(f, 1.640 + .30 * np.maximum(0, .035 - y) - z); f = np.maximum(f, -.012 - y); mouth = ball(p, (0, .100, 1.694), (.021, .03, .0065)); f = np.maximum(f, -mouth)
        hair = np.maximum(np.maximum(ball(p, (0, -.012, 1.786), (.0835, .104, .104)), y - .004), 1.690 - z); return np.minimum(f, hair)
    def hat(s, p):
        x, y, z = p[..., 0], p[..., 1], p[..., 2]; tilt = z - .10 * y; d = join(ball(p, (0, -.010, 1.795), (.0875, .108, .104)), ball(p, (0, -.030, 1.850), (.066, .072, .046)), .05); a = np.arctan2(x, y + .01)
        d = np.maximum(d, 1.800 - tilt); fold = np.maximum(ball(p, (0, -.010, 1.795), (.0935, .114, .112)), np.abs(tilt - 1.812) - .019); return join(d, fold, .004)

    def hair(s, p):
        q = mirror(p); x, y, z = p[..., 0], p[..., 1], p[..., 2]; k = s.c['hair']
        if k == 'short': return np.maximum(np.maximum(ball(p, (0, -.012, 1.786), (.0835, .104, .104)), y - .006), 1.700 - z)
        cap = ball(p, (0, -.014, 1.784), (.089, .112, .110)); line = y - .012 - .10 * np.maximum(0, z - 1.80) * 2.2; f = np.maximum(np.maximum(cap, line), 1.690 - z - .10 * y)
        f = f - .0016 * np.sin((z + .5 * np.abs(x)) * 150)
        if k == 'bun': b = ball(p, (0, -.118, 1.800), (.040, .036, .038)) - .0015 * np.sin(z * 260 + x * 90); return join(f, b, .010)
        if k == 'braid':
            P = [(.050, -.070, 1.700), (.078, -.030, 1.625), (.082, .050, 1.570), (.070, .125, 1.500), (.062, .168, 1.420), (.058, .178, 1.330), (.056, .170, 1.245)]
            b = limb(p, P, [.030, .029, .028, .027, .025, .021, .012], .02); return join(f, b - .0045 * np.abs(np.sin(z * 62)) * (z < 1.66), .015)
        return f
    def topknot(s, p):
        """What is on the head."""
        x, y, z = p[..., 0], p[..., 1], p[..., 2]; k = s.c['hat']; a = np.arctan2(x, y + .01)
        if k == 'brim':
            t = z - .05 * y; crown = np.maximum(join(ball(p, (0, -.012, 1.812), (.0885, .110, .098)), ball(p, (0, -.012, 1.862), (.066, .086, .050)), .03), 1.806 - t); crown = -join(-crown, ball(p, (0, -.012, 1.935), (.020, .070, .030)), .02)
            r = np.sqrt((x / .150) ** 2 + ((y + .008) / .172) ** 2); brim = np.maximum((r - 1) * .150, np.abs(t - 1.812 - .030 * ss(.5, 1.0, r) * (np.abs(np.sin(a)) ** 2) + .012 * ss(.6, 1, r) * (np.cos(a) > 0)) - .0055); return join(crown, brim, .008)
        if k == 'kerchief':
            t = z - .22 * y; f = np.maximum(ball(p, (0, -.014, 1.790), (.0985, .125, .121)), 1.812 - t); knot = ball(p, (0, -.132, 1.765), (.030, .018, .020)); tails = np.minimum(limb(p, [(.008, -.130, 1.765), (.026, -.142, 1.700)], [.013, .016]), limb(p, [(-.008, -.130, 1.765), (-.018, -.140, 1.690)], [.013, .015])); return np.minimum(f, np.minimum(knot, tails))
        if k == 'cap':                                                          # a ribbed fisherman's cap, rolled high
            d = np.maximum(ball(p, (0, -.012, 1.800), (.0875, .108, .100)), 1.806 - z + .06 * y); roll = np.maximum(ball(p, (0, -.012, 1.798), (.0955, .116, .118)), np.abs(z - .06 * y - 1.822) - .023); return join(d, roll - .0012 * np.sin(a * 44), .004)
        return s.hat(p)
    # ---- which joints carry each point. p is held out, as modelled
    def weights(s, p, name):
        x, z = p[:, 0], p[:, 2]; W = np.zeros((len(p), len(ORDER))); up = lambda a, b: ss(a, b, z)
        def leg(share, soft):
            th = 1 - up(.88, 1.00); kn = 1 - up(.445, .555); ft = 1 - up(.075, .150); r = ss(-soft, soft, x)
            for k, m in (('_R', r), ('_L', 1 - r)): W[:, IX['thigh' + k]] += share * m * th * (1 - kn); W[:, IX['shin' + k]] += share * m * th * kn * (1 - ft); W[:, IX['foot' + k]] += share * m * th * kn * ft
            W[:, IX['hips']] += share * (1 - th)
        def arm(m):
            q = lower(mirror(p)); el = 1 - ss(ELBOW[2] - .05, ELBOW[2] + .05, q[:, 2]); wr = 1 - ss(WRIST[2] - .015, WRIST[2] + .025, q[:, 2])
            for k, side in (('_R', x > 0), ('_L', x <= 0)): W[side, IX['upper_arm' + k]] += (m * (1 - el))[side]; W[side, IX['forearm' + k]] += (m * el * (1 - wr))[side]; W[side, IX['hand' + k]] += (m * el * wr)[side]
        if name in ('pants', 'boots', 'socks'): leg(np.ones(len(p)), .012)
        elif name == 'hands': arm(np.ones(len(p)))
        elif name in ('skin', 'beard', 'hat'): h = up(1.56, 1.66); W[:, IX['head']] = h; W[:, IX['torso']] = 1 - h
        else:
            w = s.top[name if name in s.top else 'jacket']; q = mirror(p); d = s.trunk(p, w) - s.sleeve(lower(q), w); along = (q - SHOULDER) @ (SPIN @ ((ELBOW - SHOULDER) / np.linalg.norm(ELBOW - SHOULDER)))
            m = ss(-.035, .035, d) * ss(-.055, .060, along); m[z < 1.0] *= (q[z < 1.0, 0] > .24); arm(m); t = 1 - m; b = up(1.00, 1.15); W[:, IX['torso']] += t * b; leg(t * (1 - b), .012 if name == 'under' else .10)
        return W / W.sum(1, keepdims=True)

def mesh(f, lo, hi, h, tris):
    g = [np.arange(a, b + h, h) for a, b in zip(lo, hi)]; P = np.stack(np.meshgrid(*g, indexing='ij'), -1); D = np.stack([f(P[i]) for i in range(len(g[0]))]); V, F, _, _ = marching_cubes(D, 0, spacing=(h,) * 3); V = V + lo
    V, F = simplify(V.astype(np.float32), F.astype(np.int64), target_count=tris) if len(F) > tris else (V, F); V = np.asarray(V, float); F = np.asarray(F)
    n = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); c = V[F].mean(1); return V, (F[:, ::-1] if (n * slope(f, c, .004)).sum() < 0 else F)
def slope(f, V, e): n = np.stack([f(V + d) - f(V - d) for d in np.eye(3) * e], -1); return n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-9)
def shadow(fs, V, N):                                                     # soft darkness in creases and under overlaps
    a = np.ones(len(V))
    for h, w in ((.010, .30), (.030, .35), (.080, .30)): a *= 1 - .7 * w * np.clip(1 - np.min([f(V + N * h) for f in fs], 0) / h, 0, 1)
    return a

class GLB:
    def __init__(s): s.b = bytearray(); s.j = dict(asset=dict(version='2.0'), scene=0, scenes=[dict(nodes=[])], nodes=[], meshes=[], materials=[], accessors=[], bufferViews=[])
    turn = staticmethod(lambda v: np.stack([-np.asarray(v, np.float32)[..., 0], np.asarray(v, np.float32)[..., 2], np.asarray(v, np.float32)[..., 1]], -1))
    def put(s, a, kind=None, norm=False):
        a = np.ascontiguousarray(a); s.b += b'\0' * (-len(s.b) % 4); s.j['bufferViews'].append(dict(buffer=0, byteOffset=len(s.b), byteLength=a.nbytes)); s.b += a.tobytes()
        d = dict(bufferView=len(s.j['bufferViews']) - 1, componentType={'float32': 5126, 'uint16': 5123, 'uint8': 5121}[a.dtype.name], count=len(a), type=kind or {1: 'SCALAR', 3: 'VEC3', 4: 'VEC4'}[1 if a.ndim == 1 else a.shape[1]])
        if norm: d['normalized'] = True
        if kind is None and a.dtype == np.float32: d['min'] = a.min(0).tolist(); d['max'] = a.max(0).tolist()
        s.j['accessors'].append(d); return len(s.j['accessors']) - 1
    def node(s, name, at, parent=None):
        s.j['nodes'].append(dict(name=name, translation=s.turn(V3(*at)).astype(float).tolist())); i = len(s.j['nodes']) - 1
        (s.j['scenes'][0]['nodes'] if parent is None else s.j['nodes'][parent].setdefault('children', [])).append(i); return i
    def save(s, path):
        s.b += b'\0' * (-len(s.b) % 4); s.j['buffers'] = [dict(byteLength=len(s.b))]; J = json.dumps(s.j, separators=(',', ':')).encode(); J += b' ' * (-len(J) % 4)
        open(path, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(J) + len(s.b)) + struct.pack('<II', len(J), 0x4E4F534A) + J + struct.pack('<II', len(s.b), 0x004E4942) + s.b)

TONES = dict(jacket=(.118, .050, .030), sweater=(.130, .120, .075), shirt=(.062, .075, .090), under=(.30, .255, .185), pants=(.098, .090, .068), boots=(.062, .040, .024), socks=(.20, .19, .16), skin=(.40, .245, .165), beard=(.070, .040, .022), hat=(.105, .092, .068), straps=(.055, .042, .028))
PACK = V3(0, -.140, 1.02)                                                # where the pack hangs, as in src/person.js

def shape(c=None, out=None):
    m = Man(c).fit(); c = m.c
    tops = {n: m.top_of(n) for n in m.top}; boots = lambda p: m.foot(p, True); socks = lambda p: m.foot(p, False); hands = lambda p: m.hand(lower(mirror(p))); face, hat = m.face, (m.topknot if c else m.hat); beard = m.beard if not c or c.get('beard') else m.hair
    if c.get('beard') == 'long': beard = lambda p: join(m.beard(p), np.maximum(ball(p, (0, .062, 1.640), (.050, .048, .062)) - .002 * np.sin(p[..., 0] * 160), .020 - p[..., 1]), .02)
    def straps(p):                                                      # two bands that lie on the coat, over the shoulder and back under the arm
        c = m.trunk(p, m.top['jacket']); x = np.abs(p[..., 0]); return np.maximum(np.maximum(np.abs(c - .006) - .009, np.abs(x - .108 - .02 * ss(1.35, 1.2, p[..., 2])) - .021), np.maximum(1.17 - p[..., 2], -p[..., 1] - .125))
    wide = (.70, .20, 1.70); worn = [tops['jacket'], m.pants, boots, hands, face, beard, hat]
    spec = [('jacket', tops['jacket'], (-.70, -.19, .79), wide, .0070, 7000), ('sweater', tops['sweater'], (-.70, -.18, .86), wide, .0070, 6000), ('shirt', tops['shirt'], (-.70, -.18, .81), wide, .0070, 6000), ('under', tops['under'], (-.70, -.17, .06), wide, .0070, 7500),
            ('pants', m.pants, (-.24, -.18, .03), (.24, .17, 1.04), .0065, 4000), ('boots', boots, (-.21, -.13, -.01), (.21, .24, .26), .0060, 2000), ('socks', socks, (-.20, -.13, -.01), (.20, .23, .31), .0060, 900),
            ('hands', hands, (-.80, -.09, .74), (.80, .13, 1.18), .0042, 2600), ('skin', face, (-.12, -.12, 1.47), (.12, .16, 1.93), .0048, 3000), ('beard', beard, (-.12, -.17, 1.20 if c.get('hair') == 'braid' else 1.56), (.12, .22, 1.91), .0048, 2600), ('hat', hat, (-.17, -.20, 1.66), (.17, .19, 1.96), .0045, 2400), ('straps', straps, (-.16, -.16, 1.14), (.16, .18, 1.64), .0055, 900)]
    parts = {}
    for name, f, lo, hi, h, tris in spec:
        V, F = mesh(f, V3(*lo), V3(*hi), h, tris); N = slope(f, V, .005); over = dict(sweater=[tops['sweater'], m.pants, hands, face, beard], shirt=[tops['shirt'], m.pants, hands, face, beard], under=[tops['under'], socks, hands, face, beard], socks=[tops['under'], socks], pants=[m.pants], boots=[boots]).get(name, worn)
        c = shadow(over, V, N); W = m.weights(V, name)
        a = sum(W[:, IX[j + t]] for j in ('upper_arm', 'forearm', 'hand') for t in ('_R', '_L'))[:, None]; q = mirror(V); down = lower(q); down[:, 0] *= np.sign(V[:, 0]); V = V * (1 - a) + down * a
        n = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); N = np.zeros_like(V); [np.add.at(N, F[:, i], n) for i in range(3)]; N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12
        o = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, o, 1); w /= w.sum(1, keepdims=True); parts.setdefault({'hands': 'skin'}.get(name, name), []).append((V, N, c, F, np.where(w > 0, o, 0).astype(np.uint8), w.astype(np.float32))); print(name, len(F), flush=True)
    g = GLB(); N = {'builder': g.node('builder', (0, 0, 0))}
    for n in ORDER: p = PARENT[n]; N[n] = g.node(n, V3(*JOINTS[n]) - (V3(*JOINTS[p]) if p in JOINTS else 0), N[p])
    prims = []
    for name, ps in parts.items():
        V, n, c, j, w = (np.concatenate([p[i] for p in ps]) for i in (0, 1, 2, 4, 5)); at = np.cumsum([0] + [len(p[0]) for p in ps]); F = np.concatenate([p[3] + o for p, o in zip(ps, at)]); g.j['materials'].append(dict(name=name, pbrMetallicRoughness=dict(baseColorFactor=[*m.c.get('tones', {}).get(name, TONES[name]), 1])))
        col = (np.clip(np.stack([c, c, c, np.ones(len(c))], 1), 0, 1) * 255 + .5).astype(np.uint8)
        prims.append(dict(attributes=dict(POSITION=g.put(g.turn(V)), NORMAL=g.put(g.turn(n)), COLOR_0=g.put(col, norm=True), JOINTS_0=g.put(j), WEIGHTS_0=g.put(w)), indices=g.put(F.ravel().astype(np.uint16)), material=len(g.j['materials']) - 1))
    g.j['meshes'].append(dict(name='man', primitives=prims)); M = np.tile(np.eye(4, dtype=np.float32), (len(ORDER), 1, 1)); M[:, 3, :3] = [-g.turn(V3(*JOINTS[n])) for n in ORDER]
    g.j['skins'] = [dict(joints=[N[n] for n in ORDER], inverseBindMatrices=g.put(M.reshape(-1, 16), 'MAT4'), skeleton=N['hips'])]; g.j['accessors'][-1]['count'] = len(ORDER)
    g.j['nodes'].append(dict(name='body', mesh=0, skin=0)); g.j['scenes'][0]['nodes'].append(len(g.j['nodes']) - 1); g.node('pack_mount', PACK - V3(*JOINTS['torso']), N['torso'])
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'art', (out or 'builder') + '.glb'); g.save(out); print(sum(len(p[3]) for q in parts.values() for p in q), 'triangles,', os.path.getsize(out) // 1024, 'KB')

# Everyone is the Builder's shape with these changes, on the same joints. How tall they are is set in src/people.js.
PEOPLE = dict(
  builder=dict(),
  hunter=dict(wide=.93, deep=.93, arm=.94, leg=.94, hair='short', hat='brim', jaw=.96, tones=dict(hat=(.075, .045, .025), beard=(.045, .028, .018), pants=(.070, .078, .050), skin=(.33, .19, .12))),
  forager=dict(wide=.90, deep=.93, shoulder=.92, hip=1.09, bust=.024, arm=.88, leg=.96, hair='braid', hat='beanie', jaw=.95, soft=1, neck=.84, nose=.82, tones=dict(hat=(.135, .100, .052), beard=(.072, .032, .017), pants=(.085, .072, .055), skin=(.45, .28, .20))),
  fisher=dict(wide=1.05, deep=1.08, belly=.045, arm=1.05, leg=1.04, beard='long', hat='cap', nose=1.12, tones=dict(hat=(.045, .055, .068), beard=(.33, .32, .30), pants=(.055, .062, .072), skin=(.42, .235, .165))),
  crafter=dict(wide=.93, deep=.96, shoulder=.93, hip=1.08, bust=.026, arm=.91, leg=.98, hair='bun', hat='kerchief', jaw=.96, soft=1, neck=.86, nose=.88, tones=dict(hat=(.150, .062, .042), beard=(.24, .235, .225), pants=(.105, .085, .060), skin=(.27, .150, .095))))
if __name__ == '__main__':
    import sys
    for n in sys.argv[1:] or PEOPLE: print('==', n); shape(PEOPLE[n], 'builder' if n == 'builder' else 'person_' + n)
