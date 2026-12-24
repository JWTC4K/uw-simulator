"""Paints the ground, rock, bark, needle and leaf textures of Mount Pilchuck (public/assets/pnw). Everything is drawn here, stroke by stroke; no photographs are used.
Run: python tools/make_pnw.py [name ...]"""
import math, os, sys
import cv2
import numpy as np
from PIL import Image
OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'assets', 'pnw'); os.makedirs(OUT, exist_ok=True)
N = 1024

def noise(n, f, rng, fy=None):
    """Tiling smooth noise with f cells across (fy down), 0 to 1."""
    fy = fy or f; g = rng.random((fy, f)).astype(np.float32); y, x = np.mgrid[0:n, 0:n].astype(np.float32); u, v = x / n * f, y / n * fy; i, j = np.floor(u).astype(int), np.floor(v).astype(int); a, b = u - i, v - j; a, b = a * a * (3 - 2 * a), b * b * (3 - 2 * b)
    return (g[j % fy, i % f] * (1 - a) + g[j % fy, (i + 1) % f] * a) * (1 - b) + (g[(j + 1) % fy, i % f] * (1 - a) + g[(j + 1) % fy, (i + 1) % f] * a) * b
def fbm(n, f, rng, o=5, fy=None):
    s = np.zeros((n, n), np.float32); a = .5; t = 0
    for k in range(o): s += a * noise(n, f << k, rng, (fy or f) << k); t += a; a *= .55
    return s / t
def cells(n, count, rng, sx=1., sy=1., warp=None):
    """Tiling Voronoi: distance to the nearest and second nearest seed, and which seed it is. sx, sy stretch the metric."""
    from scipy.spatial import cKDTree
    p = rng.random((count, 2)) * n; q = np.concatenate([p + [i * n, j * n] for i in (-1, 0, 1) for j in (-1, 0, 1)]); t = cKDTree(q * [sx, sy]); y, x = np.mgrid[0:n, 0:n].astype(np.float32)
    if warp is not None: x = x + warp[0]; y = y + warp[1]
    d, i = t.query(np.stack([x.ravel() * sx, y.ravel() * sy], 1), k=2, workers=-1); return d[:, 0].reshape(n, n), d[:, 1].reshape(n, n), (i[:, 0] % count).reshape(n, n)
def srgb(h): return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], np.float32)
def mix(a, b, k): k = np.clip(k, 0, 1)[..., None] if np.ndim(k) else k; return a * (1 - k) + b * k
def step(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def normal(h, k):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k; l = np.sqrt(dx * dx + dy * dy + 1); return np.stack([-dx / l, dy / l], -1)
def save(name, col, h, k, q=88):
    """Colour, and a second picture with the slope of the surface in red and green and its height in blue."""
    h = h.astype(np.float32); Image.fromarray(np.clip(col, 0, 255).astype(np.uint8)).save(f'{OUT}/{name}.webp', quality=q, method=6); nr = normal(h, k) * .5 + .5; hh = (h - h.min()) / (np.ptp(h) + 1e-6)
    Image.fromarray((np.dstack([nr, hh]) * 255).clip(0, 255).astype(np.uint8)).save(f'{OUT}/{name}_n.webp', quality=90, method=6); print(name, col.mean((0, 1)).round())
class Paper:
    """A tiling sheet that takes strokes with a height, so that later strokes lie on top."""
    def __init__(s, n, col, h): s.n = n; s.c = col.astype(np.float32).copy(); s.h = h.astype(np.float32).copy()
    def stroke(s, pts, w, col, up, shade=.35):
        pts = np.asarray(pts, np.float32); lo = pts.min(0) - w - 2; hi = pts.max(0) + w + 2
        x0, y0 = np.floor(lo).astype(int); x1, y1 = np.ceil(hi).astype(int); m = np.zeros((y1 - y0, x1 - x0), np.uint8); p = ((pts - [x0, y0]) * 16).astype(np.int32)
        cv2.polylines(m, [p.reshape(-1, 1, 2)], False, 255, max(1, int(round(w))), cv2.LINE_AA, 4); s.blend(x0, y0, m.astype(np.float32) / 255, col, up, shade)
    def shape(s, pts, col, up, shade=.35, dome=0.):
        pts = np.asarray(pts, np.float32); lo = pts.min(0) - 2; hi = pts.max(0) + 2; x0, y0 = np.floor(lo).astype(int); x1, y1 = np.ceil(hi).astype(int); m = np.zeros((y1 - y0, x1 - x0), np.uint8); cv2.fillPoly(m, [((pts - [x0, y0]) * 16).astype(np.int32).reshape(-1, 1, 2)], 255, cv2.LINE_AA, 4)
        a = m.astype(np.float32) / 255; d = None
        if dome: d = cv2.distanceTransform((m > 127).astype(np.uint8), cv2.DIST_L2, 3); d = np.sqrt(np.clip(d / (d.max() + 1e-6), 0, 1)) * dome
        s.blend(x0, y0, a, col, up, shade, d)
    def blend(s, x0, y0, a, col, up, shade, d=None):
        h, w = a.shape; yy = np.arange(y0, y0 + h) % s.n; xx = np.arange(x0, x0 + w) % s.n; ix = np.ix_(yy, xx); sh = np.ix_((yy + 3) % s.n, (xx + 2) % s.n); s.c[sh] *= (1 - a * shade * .6)[..., None]
        col = np.asarray(col, np.float32); t = np.ones_like(a) if d is None else .72 + .4 * d / (d.max() + 1e-6); s.c[ix] = s.c[ix] * (1 - a[..., None]) + col * t[..., None] * a[..., None]; s.h[ix] = s.h[ix] * (1 - a) + (s.h[ix] * .5 + up + (0 if d is None else d)) * a

def needles(P, rng, count, pal, L, up, w=(1, 2.2)):
    for _ in range(count):
        x, y = rng.random(2) * P.n; a = rng.random() * 6.283; l = rng.uniform(*L); b = a + rng.uniform(-.25, .25); P.stroke([(x, y), (x + math.cos(a) * l * .5, y + math.sin(a) * l * .5), (x + math.cos(a) * l * .5 + math.cos(b) * l * .5, y + math.sin(a) * l * .5 + math.sin(b) * l * .5)], rng.uniform(*w), pal[rng.integers(len(pal))] * rng.uniform(.7, 1.2), up * rng.uniform(.6, 1.2), .3)
def twig(P, rng, x, y, a, l, w, col, up):
    pts = [(x, y)]
    for _ in range(6): a += rng.uniform(-.22, .22); x += math.cos(a) * l / 6; y += math.sin(a) * l / 6; pts.append((x, y))
    P.stroke(pts, w, col * rng.uniform(.8, 1.15), up, .5); P.stroke([(p[0] - .6, p[1] - .8) for p in pts], max(1, w * .4), col * 1.5, up * 1.1, 0)
    if w > 3:
        for k in (2, 3, 4):
            if rng.random() < .7: twig(P, rng, *pts[k], a + rng.choice([-1, 1]) * rng.uniform(.5, 1), l * .4, w * .5, col, up)

def duff():
    r = np.random.default_rng(11); f = fbm(N, 6, r); g = fbm(N, 40, r, 3); c = mix(srgb('#2a1c11'), srgb('#4a3320'), f * .7 + g * .5); P = Paper(N, c, f * 3 + g * 2)
    old = [srgb(x) for x in ('#5b3a20', '#7a4e2a', '#4a3221', '#8a6238', '#6a4a31', '#3b2a1d')]; dry = [srgb(x) for x in ('#9a6f3f', '#b08a55', '#7d5630', '#6b4527', '#a37a4c')]
    needles(P, r, 9000, old, (14, 30), .8)
    for _ in range(46): twig(P, r, *(r.random(2) * N), r.random() * 6.28, r.uniform(60, 220), r.uniform(2, 6), srgb('#5e4a3a'), 3)
    needles(P, r, 8000, old + dry, (12, 28), .9)
    for _ in range(26):  # small cones: overlapping scales
        x, y = r.random(2) * N; a = r.random() * 6.28; L = r.uniform(26, 40); W = L * .32; ca, sa = math.cos(a), math.sin(a)
        for k in range(7):
            t = k / 6; ww = W * math.sin(.35 + t * 2.5); 
            for s in (-.6, 0, .6): px = (t - .5) * L; py = s * ww; q = [(px + math.cos(u) * L * .13, py + math.sin(u) * ww * .55) for u in np.linspace(0, 6.28, 9)]; P.shape([(x + ca * u - sa * v, y + sa * u + ca * v) for u, v in q], srgb('#7c5534') * r.uniform(.8, 1.2) * (1 - .25 * abs(s)), 3, .5, 2)
    needles(P, r, 5000, dry, (12, 26), 1.1); needles(P, r, 500, [srgb('#4f6b2c'), srgb('#6b7f38')], (10, 22), 1.2)
    for _ in range(130):  # huckleberry leaves, some already turned
        x, y = r.random(2) * N; a = r.random() * 6.28; l = r.uniform(7, 15); q = [(math.cos(u) * l, math.sin(u) * l * .5) for u in np.linspace(0, 6.28, 12)]; P.shape([(x + math.cos(a) * u - math.sin(a) * v, y + math.sin(a) * u + math.cos(a) * v) for u, v in q], [srgb(h) for h in ('#8c6a2e', '#7a3f1f', '#5f6b2d', '#a5803a', '#5a3a22')][r.integers(5)], 2, .5)
    save('duff', P.c, P.h, .55)

def moss():
    r = np.random.default_rng(12); f = fbm(N, 5, r); P = Paper(N, mix(srgb('#141d08'), srgb('#25330f'), f), f * 16); pal = [srgb(h) for h in ('#4c6418', '#5f7a1f', '#3c5214', '#728a2b', '#87993a', '#31470f')]
    for q in range(3):
        for _ in range(3600):  # a feather moss frond: a stem with paired, shrinking leaflets
            x, y = r.random(2) * N; a = r.random() * 6.28; l = r.uniform(16, 34); col = pal[r.integers(len(pal))] * r.uniform(.6, .85) * (.8 + q * .17); ca, sa = math.cos(a), math.sin(a); up = 1 + q; P.stroke([(x, y), (x + ca * l, y + sa * l)], 1.6, col * .8, up, .4)
            for k in range(1, 6):
                t = k / 6; m = l * .34 * (1 - t * .8)
                for s in (-1, 1): b = a + s * .95; px, py = x + ca * l * t, y + sa * l * t; P.stroke([(px, py), (px + math.cos(b) * m, py + math.sin(b) * m)], 2, col * (1 + .25 * t), up + .4, .22)
    c = P.c * (.82 + .4 * f)[..., None]; needles(P, r, 260, [srgb('#7a4e2a'), srgb('#9a6f3f')], (12, 24), 1.4); save('moss', np.where((np.abs(P.c - c).sum(-1) > 1e9)[..., None], P.c, P.c * (.82 + .4 * f)[..., None]), P.h, .5)

def trail():
    r = np.random.default_rng(13); f = fbm(N, 5, r); g = fbm(N, 90, r, 3); w = fbm(N, 14, r); c = mix(mix(srgb('#6f5a43'), srgb('#94795a'), f), srgb('#4b3c2e'), step(.55, .75, w) * .6) * (.75 + .5 * g)[..., None]; P = Paper(N, c, f * 5 + g * 3)
    pal = [srgb(h) for h in ('#8f8a80', '#a7a196', '#7b756b', '#b7b0a2', '#8a7a67', '#6a665f', '#9d8f7b')]
    for lo, hi, n in ((2, 5, 5200), (5, 11, 900), (11, 24, 130), (24, 46, 16)):
        for _ in range(n):
            x, y = r.random(2) * N; s = r.uniform(lo, hi); k = 6 + r.integers(4); a0 = r.random() * 6.28; e = r.uniform(.55, .95); q = []
            for i in range(k): u = a0 + (i + r.uniform(-.25, .25)) / k * 6.283; d = s * r.uniform(.78, 1.05); q.append((math.cos(u) * d, math.sin(u) * d * e))
            t = r.random() * 6.28; q = [(x + math.cos(t) * u - math.sin(t) * v, y + math.sin(t) * u + math.cos(t) * v) for u, v in q]; P.shape(q, pal[r.integers(len(pal))] * r.uniform(.72, 1.05), s * .10, .55, s * .16)
    needles(P, r, 700, [srgb('#8a6238'), srgb('#6a4a31'), srgb('#a37a4c')], (10, 24), .5); P.c *= (.88 + .24 * noise(N, 256, r))[..., None]; save('trail', P.c, P.h, .7)

def granite():
    r = np.random.default_rng(14); d, e, i = cells(N, 26000, r); k = r.random(26000)[i]; c = np.where((k < .17)[..., None], srgb('#3a3a3c'), np.where((k < .52)[..., None], srgb('#a7a8a6'), np.where((k < .87)[..., None], srgb('#cdcbc4'), srgb('#d4c0b0')))) * (.86 + .28 * r.random(26000)[i])[..., None]
    f = fbm(N, 4, r); m = fbm(N, 9, r); c = c * (.72 + .5 * f)[..., None]; c = mix(c, srgb('#7d7467'), step(.52, .78, m) * .5); c = mix(c, srgb('#55575a'), step(.55, .8, fbm(N, 3, r)) * .45)
    wx, wy = (fbm(N, 6, r) - .5) * 150, (fbm(N, 6, r) - .5) * 150; h = f * 26 + m * 14 + (1 - k) * .8 + fbm(N, 60, r, 3) * 4
    for n, wd, dp in ((7, 5, 16), (24, 2.2, 5)):  # joints and hairlines
        a, b, _ = cells(N, n, r, warp=(wx, wy)); q = np.exp(-((b - a) / wd) ** 2) * step(.38, .6, fbm(N, 5, r)); h -= q * dp; c = mix(c, srgb('#2c2a27'), q * .75)
    P = Paper(N, c, h)
    for hx, lo, hi, n, up in (('#7f8b3d', 6, 34, 60, .8), ('#9aa35a', 4, 20, 90, .7), ('#8f948c', 8, 44, 60, .5), ('#2b2b29', 3, 14, 110, .4), ('#b9bdb2', 5, 24, 70, .6), ('#b06a2c', 3, 10, 20, .6)):
        for _ in range(n):  # crusts of lichen: map lichen is yellow-green with a black edge
            x, y = r.random(2) * N; s = r.uniform(lo, hi); ph = r.random(4) * 6.28; q = [(x + math.cos(u) * s * (1 + .16 * math.sin(3 * u + ph[0]) + .1 * math.sin(7 * u + ph[1]) + .07 * math.sin(13 * u + ph[2])), y + math.sin(u) * s * (1 + .16 * math.sin(3 * u + ph[0]) + .1 * math.sin(7 * u + ph[1]) + .07 * math.sin(13 * u + ph[2]))) for u in np.linspace(0, 6.283, 48)]; base = P.c.copy() if n < 0 else None; del base
            if hx in ('#7f8b3d', '#9aa35a'): P.shape([(x + (u - x) * 1.12, y + (v - y) * 1.12) for u, v in q], srgb('#33342c'), up * .5, 0)
            P.shape(q, srgb(hx) * r.uniform(.85, 1.12), up, 0)
    g = (.8 + .4 * noise(N, 200, r)) * (.9 + .2 * noise(N, 512, r)); save('granite', mix(P.c, c, .32) * g[..., None], P.h, .42)

def heath():
    r = np.random.default_rng(15); f = fbm(N, 6, r); P = Paper(N, mix(srgb('#221c10'), srgb('#3c3219'), f), f * 12); pal = [srgb(h) for h in ('#4a5a26', '#5e6b30', '#6e7238', '#3c4a1f', '#7c7440', '#566a34')]; aut = [srgb(h) for h in ('#8a3a1c', '#a4552a', '#7a2a1a', '#b07a34', '#93682f')]
    for q in range(3):
        for _ in range(3400):
            x, y = r.random(2) * N; m = f[int(y), int(x)]; col = (aut if r.random() < .10 + .16 * m else pal); col = col[r.integers(len(col))] * r.uniform(.7, 1.1) * (.75 + q * .15); a = r.random() * 6.28
            if r.random() < .5:
                for k in range(5): b = a + (k - 2) * .35; l = r.uniform(12, 30); P.stroke([(x, y), (x + math.cos(b) * l, y + math.sin(b) * l)], 1.6, col * r.uniform(.85, 1.2), 2 + q, .3)
            else:
                for k in range(6): b = a + k * 1.05; l = r.uniform(4, 7); X, Y = x + math.cos(b) * l * 1.6, y + math.sin(b) * l * 1.6; P.shape([(X + math.cos(u) * l, Y + math.sin(u) * l * .7) for u in np.linspace(0, 6.28, 8)], col * r.uniform(.85, 1.2), 2 + q, .4)
    save('heath', P.c, P.h, .5)

def bark(name, seed, sx, count, dark, mid, light, lich, deep):
    r = np.random.default_rng(seed); w = (fbm(N, 5, r) - .5) * 70, (fbm(N, 5, r) - .5) * 130; d, e, i = cells(N, count, r, sx, 1, w); b = e - d; b = b / np.percentile(b, 92); pl = r.random(count)[i]; u = fbm(N, 22 if deep > 20 else 34, r, 3, 3 if deep > 20 else 14); fur = np.abs(2 * u - 1); b = b * (.35 + 2.6 * step(.02, .26, fur)); ridge = step(.05, .9, b); flake = fbm(N, 28, r, 4, 7); fine = fbm(N, 90, r, 3, 16); h = ridge * (.7 + .5 * pl) * deep + flake * deep * .5 + fine * deep * .18
    c = mix(srgb(dark), srgb(mid), step(.02, .4, b)); c = mix(c, srgb(light), step(.45, 1.1, b) * (.35 + .65 * flake)); c = c * (.62 + .45 * fine + .3 * pl)[..., None]; m = fbm(N, 5, r); c = mix(c, srgb('#5d6b3a'), step(.58, .78, m) * .35 * ridge)
    if lich: q = step(.60, .66, fbm(N, 9, r, 4)) * ridge; c = mix(c, srgb('#b4b8aa') * (.85 + .3 * fine)[..., None], q * lich); h += q * 1.5
    save(name, c, h, .5)

# ---------------- cut-outs
class Leafy:
    """A picture with alpha, drawn four times too large and reduced."""
    def __init__(s, w, h, k=3): s.k = k; s.w, s.h = w, h; s.c = np.zeros((h * k, w * k, 3), np.float32); s.a = np.zeros((h * k, w * k), np.float32)
    def put(s, m, x0, y0, col):
        h, w = m.shape; H, W = s.a.shape; a0, b0 = max(0, x0), max(0, y0); a1, b1 = min(W, x0 + w), min(H, y0 + h)
        if a1 <= a0 or b1 <= b0: return
        m = m[b0 - y0:b1 - y0, a0 - x0:a1 - x0, None]; s.c[b0:b1, a0:a1] = s.c[b0:b1, a0:a1] * (1 - m) + np.asarray(col, np.float32) * m; s.a[b0:b1, a0:a1] = np.maximum(s.a[b0:b1, a0:a1], m[..., 0])
    def line(s, pts, w, col):
        p = np.asarray(pts, np.float32) * s.k; w = max(1, int(round(w * s.k))); lo = np.floor(p.min(0) - w - 2).astype(int); hi = np.ceil(p.max(0) + w + 2).astype(int); m = np.zeros((hi[1] - lo[1], hi[0] - lo[0]), np.uint8); cv2.polylines(m, [((p - lo) * 16).astype(np.int32).reshape(-1, 1, 2)], False, 255, w, cv2.LINE_AA, 4); s.put(m.astype(np.float32) / 255, lo[0], lo[1], col)
    def poly(s, pts, col):
        p = np.asarray(pts, np.float32) * s.k; lo = np.floor(p.min(0) - 2).astype(int); hi = np.ceil(p.max(0) + 2).astype(int); m = np.zeros((hi[1] - lo[1], hi[0] - lo[0]), np.uint8); cv2.fillPoly(m, [((p - lo) * 16).astype(np.int32).reshape(-1, 1, 2)], 255, cv2.LINE_AA, 4); s.put(m.astype(np.float32) / 255, lo[0], lo[1], col)
    def leaf(s, x, y, a, l, w, col, rib=True, tip=.5):
        ca, sa = math.cos(a), math.sin(a); f = lambda u, v: (x + ca * u - sa * v, y + sa * u + ca * v); T = np.linspace(0, 1, 9); prof = [math.sin(math.pi * t ** (.62 + tip * .5)) for t in T]; up = [f(t * l, p * w / 2) for t, p in zip(T, prof)]; dn = [f(t * l, -p * w / 2) for t, p in zip(T, prof)]
        s.poly(up + dn[::-1], np.asarray(col) * .88); s.poly(up + [f(l, 0), f(0, 0)], np.asarray(col) * 1.08)
        if rib: s.line([f(0, 0), f(l * .92, 0)], max(.6, w * .06), np.asarray(col) * 1.35)
    def out(s):
        c = cv2.resize(s.c * s.a[..., None], (s.w, s.h), interpolation=cv2.INTER_AREA); a = cv2.resize(s.a, (s.w, s.h), interpolation=cv2.INTER_AREA); c = c / np.maximum(a, 1e-3)[..., None]; f = a > .25; full = c * f[..., None]; wt = f.astype(np.float32)
        for _ in range(9):  # colour bleeds outward, so shrunken copies have no dark fringe
            b = cv2.blur(full, (9, 9)); w = cv2.blur(wt, (9, 9)); n = (w > 0) & (wt == 0); full[n] = b[n] / w[n][:, None]; wt[n] = 1
        mean = full[f].mean(0) if f.any() else np.zeros(3); full[wt == 0] = mean; return np.dstack([full.clip(0, 255), a * 255]).astype(np.uint8)

def spray(seed, pal, wood, nl, nw, gap, spread, side, droop, fork=True, tipc=None, skip=8):
    """A bough seen from above: a stem with side twigs, all of them set with needles. The stem starts at the top."""
    r = np.random.default_rng(seed); W, H = 512, 1024; L = Leafy(W, H); pal = [srgb(p) for p in pal]; wood = srgb(wood); tipc = srgb(tipc) if tipc else None
    def shoot(x, y, a, l, w, d):
        n = max(4, int(l / 9)); pts = [(x, y)]; A = [a]
        w0 = .011 if d == 2 else .04
        for i in range(n): a += r.uniform(-w0, w0) - (.02 * (a - math.pi / 2) if d == 2 else 0) + droop * .02 * (1 if math.cos(a) > 0 else -1); x += math.cos(a) * l / n; y += math.sin(a) * l / n; pts.append((x, y)); A.append(a)
        sub = []
        if d > 0:
            for i in range(1, n):
                t = i / n
                if (i + d) % (skip if d == 2 else 4): continue
                for s in (-1, 1):
                    ll = l * side * (1 - t) ** .75 * r.uniform(.75, 1.1) + 14
                    if d == 1 and (r.random() < .12 or ll < 20): continue
                    sub.append((pts[i], A[i] + s * spread * r.uniform(.85, 1.12), min(ll, 262)))
        for p, aa, ll in sub: shoot(*p, aa, ll, w * .55, d - 1)
        L.line(pts, w, wood * r.uniform(.8, 1.1)); acc = 0
        for i in range(n):
            (x0, y0), (x1, y1) = pts[i], pts[i + 1]; seg = l / n; acc += seg
            while acc > 0:
                acc -= gap; u = r.random(); px, py = x0 + (x1 - x0) * u, y0 + (y1 - y0) * u; t = (i + u) / n; young = t > .72
                for s in (-1, 1):
                    b = A[i] + s * r.uniform(.75, 1.25); q = nl * r.uniform(.7, 1.1) * (1 - .45 * max(0, t - .8) / .2); col = pal[r.integers(len(pal))] * r.uniform(.72, 1.12); col = col if not (young and tipc is not None and r.random() < .6) else tipc * r.uniform(.8, 1.1); L.line([(px, py), (px + math.cos(b) * q * .6, py + math.sin(b) * q * .6), (px + math.cos(b + s * -.18) * q, py + math.sin(b + s * -.18) * q)], nw * r.uniform(.8, 1.2), col)
                if r.random() < .35: b = A[i] + r.uniform(-.5, .5); L.line([(px, py), (px + math.cos(b) * nl * .7, py + math.sin(b) * nl * .7)], nw, pal[r.integers(len(pal))] * 1.12)
    shoot(W / 2, 6, math.pi / 2, H * .955, 5.5, 2 if fork else 1); return L.out()
def dead():
    r = np.random.default_rng(31); L = Leafy(512, 1024); wood = srgb('#6d6257')
    def limb(x, y, a, l, w, d):
        pts = [(x, y)]; n = 9
        for i in range(n):
            a += r.uniform(-.13, .13) - (.25 * (a - 1.57) if d == 2 else 0); x += math.cos(a) * l / n; y += math.sin(a) * l / n; pts.append((x, y))
            if d and r.random() < .8: limb(x, y, a + r.choice([-1, 1]) * r.uniform(.5, 1.1), l * r.uniform(.2, .42), w * .5, d - 1)
        L.line(pts, w, wood * r.uniform(.75, 1.15))
        for p in pts[1:]:
            if r.random() < .62:  # beard lichen
                for _ in range(r.integers(5, 14)): q = r.uniform(14, 62); b = r.uniform(-.5, .5); L.line([p, (p[0] + b * q * .5, p[1] + q * .5), (p[0] + b * q * .7, p[1] + q)], .8, srgb('#a3ab86') * r.uniform(.75, 1.15))
    limb(256, 6, 1.57, 930, 8, 2); return L.out()

def frond(seed, w, h, pal, kind):
    """A fern frond. sword: single leathery leaflets; lace: leaflets divided again."""
    r = np.random.default_rng(seed); L = Leafy(w, h); pal = [srgb(p) for p in pal]; n = 34 if kind == 'sword' else 24; stem = srgb('#5c5426')
    for i in range(n):
        t = (i + .5) / n; y = h * (.05 + .93 * t); m = math.sin(math.pi * min(1, .12 + t * .93) ** .62) if kind == 'lace' else (min(1, t * 5) ** .5) * (1 - max(0, t - .35) / .68) ** .8; l = w * .47 * max(.05, m)
        for s in (-1, 1):
            a = math.pi / 2 - s * (1.36 - .5 * t); col = pal[r.integers(len(pal))] * r.uniform(.8, 1.12)
            if kind == 'sword': L.leaf(w / 2, y, a, l, h / n * 1.02, col, True, .1)
            else:
                k = max(4, int(l / 11)); ca, sa = math.cos(a), math.sin(a); L.line([(w / 2, y), (w / 2 + ca * l, y + sa * l)], 1.4, col * .8)
                for j in range(k): u = (j + .6) / k; q = h / n * .62 * (1 - u) ** .7 + 3; [L.leaf(w / 2 + ca * l * u, y + sa * l * u, a + e * 1.15, q, q * .55, col * r.uniform(.85, 1.15), False) for e in (-1, 1)]
    L.line([(w / 2, 0), (w / 2, h * .97)], 3.4, stem); return L.out()
def sprig(seed, pal, stem, lw, berries=None, n=9, forks=3):
    """Slender stems that fan out from one root, leaves set along them with daylight between; fitted inside its cell so no edge cuts it."""
    r = np.random.default_rng(seed); L = Leafy(512, 512); pal = [srgb(p) for p in pal]; ops = []
    def tw(x, y, a, l, w, d, hue, lit):
        m = max(4, int(l / 21)); pts = [(x, y)]
        for i in range(m):
            a += r.uniform(-.13, .13) + .035 * math.cos(a) * (1 if a > -math.pi / 2 else -1); x += math.cos(a) * l / m; y += math.sin(a) * l / m; pts.append((x, y))
            if d and i in (m // 3, m // 2, 3 * m // 4)[:forks]: tw(x, y, a + (1 if i % 2 else -1) * r.uniform(.45, .85), l * r.uniform(.38, .58), w * .6, d - 1, hue + r.integers(-1, 2), lit)
        ops.append(('line', pts, w, srgb(stem) * lit * r.uniform(.85, 1.15)))
        for i, p in enumerate(pts[1:]):
            if d and i < m * .3: continue
            e = 1 if i % 2 else -1; q = lw * r.uniform(.8, 1.2) * (1 - .25 * i / m); c = pal[int(np.clip(hue + r.integers(-1, 2), 0, len(pal) - 1))] * lit * r.uniform(.82, 1.15)
            ops.append(('leaf', p, a + e * r.uniform(.7, 1.15), q, q * r.uniform(.46, .6), c))
            if r.random() < .6: ops.append(('leaf', p, a - e * r.uniform(.5, 1.2), q * .85, q * .45, c * .86))
            if berries and r.random() < .10: ops.append(('berry', (p[0] + r.uniform(-5, 5), p[1] + 8)))
        ops.append(('leaf', pts[-1], a, lw, lw * .5, pal[int(np.clip(hue, 0, len(pal) - 1))] * lit * 1.12))
    order = sorted(range(n), key=lambda k: -abs(k - (n - 1) / 2))
    for j, k in enumerate(order): tw(256 + (k - (n - 1) / 2) * 7, 508, -math.pi / 2 + (k - (n - 1) / 2) / n * 2.0 + r.uniform(-.1, .1), r.uniform(290, 400) * (1 - .22 * abs(k - (n - 1) / 2) / n * 2), 3.2, 1, int(r.integers(len(pal))), .62 + .42 * j / n)
    P = np.array([p for o in ops for p in (o[1] if o[0] == 'line' else [o[1]])]); lo, hi = P.min(0) - lw, P.max(0) + lw; k = min(490 / (hi[0] - lo[0]), 494 / (508 - lo[1])); fx = lambda p: (256 + (p[0] - (lo[0] + hi[0]) / 2) * k, 508 + (p[1] - 508) * k)
    for o in ops:
        if o[0] == 'line': L.line([fx(p) for p in o[1]], o[2], o[3])
        elif o[0] == 'leaf': L.leaf(*fx(o[1]), o[2], o[3] * k, o[4] * k, o[5])
        else: x, y = fx(o[1]); [L.poly([(x + h + math.cos(u) * R, y + h + math.sin(u) * R) for u in np.linspace(0, 6.28, 14)], srgb(berries) * m) for R, h, m in ((5.5, 0, .75), (4, -1, 1.05), (1.4, -2, 1.9))]
    return L.out()
def bunch(seed, centre):
    r = np.random.default_rng(seed); L = Leafy(512, 512)
    for q in range(9):
        x, y = (256 + math.cos(q * 2.4) * 34 * math.sqrt(q) * 1.75, 256 + math.sin(q * 2.4) * 34 * math.sqrt(q) * 1.75); s = r.uniform(58, 82); a0 = r.random() * 6.28; g = srgb(['#4f7a35', '#5d8a3c', '#43692e', '#7a7a34'][r.integers(4)])
        for k in range(6): L.leaf(x, y, a0 + k * 1.047, s * (1 if k % 3 else .8), s * .56, g * r.uniform(.82, 1.12))
        if centre == 'bract' and q % 2 == 0:
            for k in range(4): L.leaf(x, y, a0 + .5 + k * 1.571, 25, 20, srgb('#ecebdd'), False)
            for k in range(9): L.poly([(x + math.cos(k) * 4 + math.cos(u) * 2, y + math.sin(k) * 4 + math.sin(u) * 2) for u in np.linspace(0, 6.28, 7)], srgb('#7f8f4a'))
        elif centre == 'berry' and q % 2 == 0:
            for k in range(7): cx, cy = x + math.cos(k * 2.4) * 3.2 * math.sqrt(k) * 1.6, y + math.sin(k * 2.4) * 3.2 * math.sqrt(k) * 1.6; [L.poly([(cx - o + math.cos(u) * R, cy - o + math.sin(u) * R) for u in np.linspace(0, 6.28, 12)], srgb('#c8321c') * m) for R, o, m in ((6, 0, .7), (4.4, .8, 1.05), (1.3, 2, 1.7))]
    return L.out()
def ash(seed):
    r = np.random.default_rng(seed); L = Leafy(512, 512); pal = [srgb(p) for p in ('#c8762a', '#b5512a', '#a8842f', '#7f8a35', '#d09a3a')]
    for q in range(7):
        a = -math.pi / 2 + (q - 3) * .42 + r.uniform(-.1, .1); l = r.uniform(230, 330) * (1 - .06 * abs(q - 3)); x, y = 256, 505; col = pal[r.integers(len(pal))]; ex, ey = x + math.cos(a) * l, y + math.sin(a) * l; L.line([(x, y), (ex, ey)], 2.6, srgb('#6e3a22'))
        for k in range(6): t = .42 + k * .105; s = 58 * (1 - abs(t - .7) * .7); [L.leaf(x + math.cos(a) * l * t, y + math.sin(a) * l * t, a + e * 1.0, s, s * .33, col * r.uniform(.8, 1.18)) for e in (-1, 1)]
        L.leaf(ex, ey, a, 48, 17, col)
    for c in ((190, 190), (330, 230), (262, 150)):
        L.line([(256, 505), (c[0], c[1] + 14)], 2.4, srgb('#6e3a22'))
        for k in range(34): cx, cy = c[0] + r.normal() * 22, c[1] + r.normal() * 15; [L.poly([(cx - o + math.cos(u) * R, cy - o + math.sin(u) * R) for u in np.linspace(0, 6.28, 10)], srgb('#d8451a') * m) for R, o, m in ((6.5, 0, .7), (4.8, 1, 1.1), (1.4, 2.4, 1.9))]
    return L.out()
def tuft(seed, pal, wide, n, flower=False):
    r = np.random.default_rng(seed); L = Leafy(512, 512); pal = [srgb(p) for p in pal]
    for k in range(n): x = 256 + r.normal() * 46; a = -math.pi / 2 + (x - 256) / 256 * 1.1 + r.normal() * .2; l = r.uniform(240, 470); b = a + r.uniform(-.5, .5) + (x - 256) / 256 * .7; c = pal[r.integers(len(pal))] * r.uniform(.6, 1.12); p1 = (x + math.cos(a) * l * .5, 510 + math.sin(a) * l * .5); p2 = (p1[0] + math.cos((a + b) / 2) * l * .3, p1[1] + math.sin((a + b) / 2) * l * .3); p3 = (p2[0] + math.cos(b) * l * .22, p2[1] + math.sin(b) * l * .22); L.line([(x, 510), p1], wide, c * .8); L.line([p1, p2], wide * .8, c); L.line([p2, p3], wide * .45, c * 1.15)
    if flower:
        for k in range(3): x = 256 + (k - 1) * 70; top = 60 + k * 26; L.line([(256 + (k - 1) * 20, 508), (x, top)], 3.4, srgb('#7f8f4a')); [L.poly([(x + ox + math.cos(u) * 4.6, y + math.sin(u) * 4) for u in np.linspace(0, 6.28, 8)], srgb('#efeddc') * r.uniform(.8, 1.05)) for y in range(top, top + 96, 5) for ox in (r.normal(0, 13) * (1 - .4 * (y < top + 25)), r.normal(0, 13))]
    return L.out()
def heather(seed):
    r = np.random.default_rng(seed); L = Leafy(512, 512); pal = [srgb(p) for p in ('#4d5f2a', '#5f7033', '#3e4f22', '#70793c')]
    for k in range(34):
        x = 256 + r.normal() * 88; a = -1.57 + (x - 256) / 256 * .8 + r.normal() * .15; l = r.uniform(170, 390); y = 510; n = int(l / 8)
        for i in range(n):
            a += r.uniform(-.06, .06); X, Y = x + math.cos(a) * 8, y + math.sin(a) * 8; L.line([(x, y), (X, Y)], 2, srgb('#5a4630')); x, y = X, Y; c = pal[r.integers(4)] * r.uniform(.75, 1.15) * (.75 + .4 * i / n)
            for s in (-1, 1): L.line([(x, y), (x + math.cos(a + s * .9) * 13, y + math.sin(a + s * .9) * 13)], 3, c)
        if r.random() < .35: [L.poly([(x + ox + math.cos(u) * 7, y + oy + math.sin(u) * 8.5) for u in np.linspace(0, 6.28, 9)], srgb('#c8577e') * m) for ox, oy, m in ((-8, 4, .9), (7, 6, 1.05), (0, -5, 1.15))]
    return L.out()
def atlas(name, rows, q=92):
    im = np.concatenate([np.concatenate(r, 1) for r in rows], 0); Image.fromarray(im, 'RGBA').save(f'{OUT}/{name}.webp', quality=q, method=6, exact=True); print(name, im.shape)

JOBS = {
    'duff': duff, 'moss': moss, 'trail': trail, 'granite': granite, 'heath': heath,
    'bark': lambda: bark('bark', 21, 3.4, 260, '#1f1510', '#5a4333', '#8d7c6b', 0, 26), 'bark2': lambda: bark('bark2', 22, 1.9, 900, '#2f2822', '#5f564c', '#837b70', .8, 11),
    'boughs': lambda: atlas('boughs', [[spray(41, ('#3c5426', '#48622b', '#33491f', '#557034'), '#54412c', 14, 2.1, 2.5, .86, .40, 0, tipc='#6f8a3c'), spray(42, ('#4a6430', '#587338', '#3f5829', '#65803f'), '#5b4631', 9.5, 1.9, 2.1, .74, .46, .5, tipc='#83a04c', skip=7), spray(43, ('#365038', '#42604a', '#2e4530', '#577560'), '#5d5145', 14, 2.6, 2.1, .8, .36, 0, tipc='#7d9a78'), dead()]]),
    'plants': lambda: atlas('plants', [
        [np.concatenate([frond(51, 256, 1024, ('#3f6424', '#4b742b', '#35561f'), 'sword'), frond(52, 256, 1024, ('#5f8a34', '#6f9a3d', '#527a2c'), 'lace')], 1), np.concatenate([np.concatenate([sprig(61, ('#4a7032', '#56803a', '#648e40', '#7fa044', '#9aa648'), '#5a5a30', 25), sprig(62, ('#7a1f1c', '#9c2c1f', '#b8401f', '#cc6426', '#d18a34', '#a88a3a'), '#5e3626', 25, '#2a2a4a')], 1), np.concatenate([sprig(63, ('#345426', '#3c5f2c', '#486e33', '#567c3c'), '#6a4632', 44, None, 8, 2), ash(64)], 1)], 0), np.concatenate([bunch(65, 'bract'), bunch(66, 'berry')], 0)],
        [np.concatenate([tuft(71, ('#7c8a44', '#94994f', '#6a7a3a', '#a89a5c'), 3.2, 90), tuft(72, ('#8a9a55', '#7a8a48', '#9aa564'), 4, 70, True), heather(73), tuft(74, ('#b89a58', '#a88a4c', '#c8ac6a', '#8f8a48'), 2.6, 100)], 1)]]),
}
for k in (sys.argv[1:] or JOBS): JOBS[k]()
