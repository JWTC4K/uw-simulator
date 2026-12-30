"""Paints the pictures of the loading screen: a place on campus behind each slide and an inked figure to stand in front of it.

The figures and places are photographed in the running game with tools/dev/loadart.js, which leaves them in a folder:
NAME.png (the figure on nothing), NAME_n.png (its surface directions, for the ink lines) and b_PLACE.png.
Then: python tools/make_loading.py FOLDER. The results go to public/assets/loading."""
import os, sys
import cv2, numpy as np
from PIL import Image

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'public', 'assets', 'loading')
hx = lambda c: np.array([int(c[i:i + 2], 16) for i in (1, 3, 5)], np.float32) / 255
lum = lambda im: im @ np.array([.3, .59, .11], np.float32)
def sm(x, a, b): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def ell(r): r = int(r); return cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1))
def read(p, mode): return np.asarray(Image.open(p).convert(mode)).astype(np.float32) / 255
def save(name, im, q): Image.fromarray((np.clip(im, 0, 1) * 255 + .5).astype(np.uint8)).save(os.path.join(OUT, name + '.webp'), quality=q, method=6)

def steps(l, edges, soft):
    """Flat areas of shade with a narrow soft step between them, the way an inked picture is coloured."""
    return sum(sm(l, e - soft, e + soft) for e in edges) / len(edges)
def flat(rgb, n=3):
    b = cv2.cvtColor((np.clip(rgb, 0, 1) * 255).astype(np.uint8), cv2.COLOR_RGB2BGR)
    for _ in range(n): b = cv2.bilateralFilter(b, 11, 26, 9)
    return cv2.cvtColor(b, cv2.COLOR_BGR2RGB).astype(np.float32) / 255
def pen(l, s, p, eps, phi=9):
    """Ink where the picture is darker than its surroundings."""
    a = cv2.GaussianBlur(l, (0, 0), s); b = cv2.GaussianBlur(l, (0, 0), s * 1.6); return np.clip(1 + np.tanh(phi * ((1 + p) * a - p * b - eps)), 0, 1)

def figure(src, name, high=1120, stand=False, shade='#3a1c66', sat=1.3, pn=(2.0, 14, .05), bright=1.1, outline=5, lines=True, fix=None):
    """One figure from its photograph: flat colour, violet shadows, black ink. stand: the feet are in the picture; otherwise the figure is cut off by the bottom of the screen."""
    im = read(f'{src}/{name}.png', 'RGBA').copy(); nm = read(f'{src}/{name}_n.png', 'RGB').copy() if lines else None
    if fix: fix(im, nm)
    ys, xs = np.where(im[..., 3] > .05); y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1; im = im[y0:y1, x0:x1]; k = high / (y1 - y0); w, h = int((x1 - x0) * k), high; fi = cv2.INTER_CUBIC if k > 1 else cv2.INTER_AREA
    al = np.clip(cv2.resize(im[..., 3], (w, h), interpolation=fi), 0, 1); pm = cv2.resize(im[..., :3] * im[..., 3:], (w, h), interpolation=fi); rgb = np.clip(pm / np.maximum(al[..., None], 1e-3), 0, 1); P = 24
    end = 'constant' if stand else 'edge'; al = np.pad(np.pad(al, ((P, 0), (P, P))), ((0, P), (0, 0)), mode=end); rgb = np.pad(rgb, ((P, P), (P, P), (0, 0)), mode='edge')
    f = flat(rgb * bright); l = lum(f); g = np.sqrt(np.clip(l, 0, 1)); t = steps(g, [.2, .36, .52, .68, .84], .035)
    m = np.clip((.06 + .98 * t) / np.maximum(g, .05), .5, 1.7) ** 1.35; c = np.clip(f * (1 + (m[..., None] - 1) * .8), 0, 1); m = lum(c)[..., None]; c = np.clip(m + (c - m) * sat, 0, 1)
    dark = (1 - sm(g, .18, .5))[..., None]; c = c * (1 - dark * .5) + (c * .55 + hx(shade) * .42) * dark * .5
    hi = sm(cv2.GaussianBlur(l, (0, 0), 1.5), .72, .86)[..., None]; c += (np.array([1, .97, .86], np.float32) - c) * hi * .45
    ink = pen(cv2.GaussianBlur(np.where(al > .5, lum(rgb), .5).astype(np.float32), (0, 0), .8), *pn)
    if lines:
        n = cv2.resize(nm[y0:y1, x0:x1], (w, h), interpolation=fi); n = cv2.GaussianBlur(np.pad(n, ((P, P), (P, P), (0, 0)), mode='edge' if not stand else 'constant'), (0, 0), 1.3)
        e = sum(cv2.Sobel(n[..., i], cv2.CV_32F, 1, 0) ** 2 + cv2.Sobel(n[..., i], cv2.CV_32F, 0, 1) ** 2 for i in range(3)) ** .5; e = np.clip(cv2.GaussianBlur(cv2.dilate(sm(e, .75, 1.35), ell(1)), (0, 0), .8), 0, 1); ink = ink * (1 - e)
    c = c * ink[..., None] + np.array([.035, .02, .06], np.float32) * (1 - ink[..., None])
    A = (al > .5).astype(np.float32); o = np.clip(cv2.GaussianBlur(cv2.dilate(A, ell(outline)), (0, 0), 1.), 0, 1); e = cv2.GaussianBlur(cv2.erode(A, ell(1)), (0, 0), .9)[..., None]; c = c * e + np.array([.03, .015, .05], np.float32) * (1 - e)
    if not stand: c, o = c[:-P], o[:-P]
    save(name, np.dstack([c, o]), 86); print(name, c.shape[1], c.shape[0])

def place(src, name, pal, size=(1440, 780), n=6, line='#5a3a78', own=.3, crop=(0, 0, 1, 1), sun=None):
    """A place on campus in a few flat tints. It holds back, so the figure in front reads."""
    w, h = size; im = read(f'{src}/b_{name}.png', 'RGB'); H, W = im.shape[:2]; im = im[int(crop[1] * H):int(crop[3] * H), int(crop[0] * W):int(crop[2] * W)]; k = max(w / im.shape[1], h / im.shape[0]); im = cv2.resize(im, None, fx=k, fy=k, interpolation=cv2.INTER_CUBIC)
    y, x = (im.shape[0] - h) // 2, (im.shape[1] - w) // 2; im = np.ascontiguousarray(np.clip(im[y:y + h, x:x + w], 0, 1)); f = flat(im, 4); l = np.sqrt(lum(f)); lo, hi = np.percentile(l, 2), np.percentile(l, 98); l = np.clip((l - lo) / (hi - lo), 0, 1) ** 1.35
    P = np.stack([hx(c) for c in pal]); t = steps(l, [(i + .5) / n for i in range(n)], .03) * (len(pal) - 1); i = np.clip(t.astype(int), 0, len(pal) - 2); c = P[i] + (P[i + 1] - P[i]) * (t - i)[..., None]; m = lum(c)[..., None]; c = np.clip(m + (c - m) * 1.18, 0, 1); c = c * (1 - own) + np.clip(f * 1.15, 0, 1) * own
    ink = 1 - (1 - pen(cv2.GaussianBlur(lum(im), (0, 0), .8), 1.5, 14, .1)) * .55; c = c * ink[..., None] + hx(line) * (1 - ink[..., None])
    if sun: yy, xx = np.mgrid[0:h, 0:w].astype(np.float32); g = np.exp(-((xx - sun[0] * w) ** 2 + (yy - sun[1] * h) ** 2) / (2 * (sun[2] * w) ** 2))[..., None]; c = 1 - (1 - c) * (1 - g * hx(sun[3]) * .6)
    save('b_' + name, c, 84)

def dean(im, nm):
    """Closes a gap in the mesh under the jacket and puts a sunset in the lenses."""
    x0, y0, x1, y1 = 590, 1135, 800, 1420; t = np.linspace(0, 1, x1 - x0, dtype=np.float32)[None, :, None]; f = np.zeros((y1 - y0, x1 - x0), np.float32); f[24:-24, 24:-24] = 1; f = cv2.GaussianBlur(f, (0, 0), 9)[..., None]
    for q in (im[..., :3], nm): L, R = (cv2.GaussianBlur(q[y0:y1, x - 8:x + 8].mean(1, keepdims=True), (1, 61), 14).reshape(y1 - y0, 1, 3) for x in (x0, x1)); q[y0:y1, x0:x1] = q[y0:y1, x0:x1] * (1 - f) + (L * (1 - t) + R * t) * f
    l = im[..., :3].max(-1); yy = np.mgrid[0:im.shape[0], 0:im.shape[1]][0]
    for sx, sy in LENS:
        n, lab = cv2.connectedComponents(cv2.erode(((l < .3) & (im[..., 3] > .5)).astype(np.uint8), ell(1)), connectivity=4); z = lab == lab[sy, sx]
        if not lab[sy, sx] or z.sum() > 9000: print('lens?', sx, sy, z.sum()); continue
        ys = np.where(z)[0]; t = np.clip((yy - ys.min()) / (ys.max() - ys.min()), 0, 1)[..., None] * 2.999; S = np.stack([hx(c) for c in ('#26104a', '#7a2c96', '#ec5c80', '#ffb05c')]); i = t[..., 0].astype(int); g = S[i] + (S[np.minimum(i + 1, 3)] - S[i]) * (t - i[..., None]); a = cv2.GaussianBlur(cv2.dilate(z.astype(np.float32), ell(1)), (0, 0), 1.)[..., None]; im[..., :3] = im[..., :3] * (1 - a) + g * a
LENS = ((667, 290), (767, 290))

# ---------------- the name of the game, drawn from bars: x0, y0, x1, y1 of each, with an x-height of 5
_s, _g = 1.55, .72; _w, _W = 2 * _s + _g, 3 * _s + 2 * _g
def letters(s, g, w, W3): return {
'u':(w,[(0,0,s,5),(s+g,0,w,5),(0,0,w,1.3)]),
'w':(W3,[(0,0,s,5),(s+g,0,2*s+g,5),(2*s+2*g,0,W3,5),(0,0,W3,1.3)]),
's':(w,[(0,3.85,w,5),(0,2.05,s,5),(0,2.05,w,3.05),(s+g,0,w,3.05),(0,0,w,1.15),(s+g,3.4,w,5),(0,0,s,1.6)]),
'i':(s,[(0,0,s,5),(0,5.45,s,6.7),(-.35,4.1,s,5)]),
'm':(W3,[(0,0,s,5),(s+g,0,2*s+g,5),(2*s+2*g,0,W3,5),(0,3.7,W3,5)]),
'l':(s,[(0,0,s,6.7),(-.35,5.8,s,6.7)]),
'a':(w,[(0,3.85,w,5),(s+g,0,w,5),(0,2.05,w,3.05),(0,0,s,3.05),(0,0,w,1.15),(0,3.4,s,5)]),
't':(s+1.5,[(.45,0,.45+s,6.3),(0,3.8,s+1.35,5),(.45,0,s+1.5,1.15)]),
'o':(w,[(0,0,s,5),(s+g,0,w,5),(0,0,w,1.2),(0,3.8,w,5)]),
'r':(w-.35,[(0,0,s,5),(0,3.75,w-.35,5),(s+g-.1,2.9,w-.35,5)]),
}
LETTERS, SS = letters(_s, _g, _w, _W), 3
def word(t, xh, gap=.42):
    """Mask of a word, x-height xh pixels. Returns mask, baseline from the top."""
    u=xh/5*SS; pad=int(u*1.0); wd=sum(LETTERS[c][0] for c in t)+gap*(len(t)-1); H=int(6.9*u)+2*pad; m=np.zeros((H,int(wd*u)+2*pad),np.uint8); x=0; base=H-pad
    for c in t:
        cw,rs=LETTERS[c]; one=np.zeros_like(m)
        for a,b,c2,d in rs: cv2.rectangle(one,(int(pad+(x+a)*u),int(base-d*u)),(int(pad+(x+c2)*u)-1,int(base-b*u)-1),255,-1)
        r=int(u*.27); k=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*r+1,2*r+1)); one=cv2.morphologyEx(one,cv2.MORPH_OPEN,k); r=int(u*.12); k=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*r+1,2*r+1)); one=cv2.morphologyEx(one,cv2.MORPH_CLOSE,k); m=np.maximum(m,one); x+=cw+gap
    m=cv2.resize(m,None,fx=1/SS,fy=1/SS,interpolation=cv2.INTER_AREA); return m.astype(np.float32)/255, base/SS, pad/SS
def logo():
    (a, ba, pa), (b, bb, pb) = word('uw', 430), word('simulator', 205); W, H = max(a.shape[1], b.shape[1]) + 60, 900; M = np.zeros((H, W), np.float32); yb = H - 60; ya = yb - int(6.7 / 5 * 205 + 34)
    for m, base, y in ((a, ba, ya), (b, bb, yb)): t = int(y - base); r = M[max(0, t):t + m.shape[0], 30:30 + m.shape[1]]; r[:] = np.maximum(r, m[max(0, -t):max(0, -t) + r.shape[0]])
    out = np.clip(cv2.GaussianBlur(cv2.morphologyEx(cv2.dilate(M, ell(30)), cv2.MORPH_CLOSE, ell(26)), (0, 0), 1.2), 0, 1); line = np.clip(cv2.erode(M, ell(9)) - cv2.erode(M, ell(12)), 0, 1)[..., None] * .9; c = M[..., None] * (1 - line) + np.array([176, 170, 190], np.float32) / 255 * line
    edge, _ = cv2.findContours((out > .5).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE); full = np.zeros(out.shape, np.uint8); cv2.drawContours(full, edge, -1, 1, -1); out = np.maximum(out, cv2.erode(full, ell(2)).astype(np.float32))  # no pinholes between the letters
    ys, xs = np.where(out > .02); im = np.dstack([c, out])[ys.min():ys.max() + 1, xs.min():xs.max() + 1]; save('logo', cv2.resize(im, (560, int(560 * im.shape[0] / im.shape[1])), interpolation=cv2.INTER_AREA), 92)

if __name__ == '__main__':
    S = sys.argv[1]; os.makedirs(OUT, exist_ok=True); want = sys.argv[2:]
    J = {
        'logo': lambda n: logo(),
        'girl': lambda n: figure(S, n, bright=.95), 'dean': lambda n: figure(S, n, bright=1.12, fix=dean), 'hero': lambda n: figure(S, n, bright=1.3, pn=(2.2, 13, .035)), 'giant': lambda n: figure(S, n, bright=1.15),
        'mascot': lambda n: figure(S, n, bright=1.05), 'rider': lambda n: figure(S, n, stand=True, bright=1.15, high=1040), 'dog': lambda n: figure(S, n, bright=1.02, sat=1.2, lines=False, pn=(1.6, 15, .05)),
        'quad': lambda n: place(S, n, ['#7c2f5c', '#d8648a', '#ff9fa4', '#ffc9a0', '#fff0c8'], line='#8a3f62', sun=(.2, .05, .25, '#ffe9b0')), 'suz': lambda n: place(S, n, ['#2f5a49', '#64987a', '#a3cb9c', '#d6eabd', '#f6f8de'], line='#355f48'),
        'ftn': lambda n: place(S, n, ['#24467e', '#4d86c4', '#8cc0e6', '#cfe6ee', '#fff3d2'], line='#2a4c80'), 'air': lambda n: place(S, n, ['#0f4f60', '#2b8f9b', '#78c9c0', '#cdebd0', '#fbf9e0'], line='#0f5566'),
        'ave': lambda n: place(S, n, ['#6a2a22', '#c4502a', '#f58c3a', '#ffc35a', '#fff0ae'], line='#6e3022', sun=(.52, .4, .12, '#fff2b0')), 'loop': lambda n: place(S, n, ['#1a1440', '#3a2f86', '#5a67c6', '#8fb8ea', '#eef6ff'], line='#150f36', own=.45),
        'gleeb': lambda n: figure(S, n, bright=1.05, sat=1.25), 'flung': lambda n: figure(S, n, stand=True, bright=1.1, high=1040), 'wreck': lambda n: figure(S, n, stand=True, bright=1.1, high=900, sat=1.2), 'hawk': lambda n: figure(S, n, stand=True, bright=1.7, high=640, outline=4),
        'mars': lambda n: place(S, n, ['#6a2418', '#b8482a', '#ee8248', '#ffbe7c', '#ffeac0'], line='#7a2c1c'), 'storm': lambda n: place(S, n, ['#141a3c', '#2e3a74', '#5868ac', '#93a8d8', '#e6ecff'], line='#10142e', own=.35),
        'way': lambda n: place(S, n, ['#1f4d3a', '#3f8a56', '#8cc46a', '#d8e48c', '#fff8d0'], line='#24523e', crop=(.2, .05, 1, .92)), 'sta': lambda n: place(S, n, ['#4a2468', '#a04684', '#f0787a', '#ffb878', '#ffedbc'], line='#54286c'),
        'red': lambda n: place(S, n, ['#3f2378', '#8a45b5', '#ea74a8', '#ffab86', '#ffe3a2'], line='#4a2a78', crop=(.08, 0, 1, .9)),
    }
    for k in want or J: J[k](k)
