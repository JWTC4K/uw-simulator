"""Outlines of the shop lettering at University Village, for the solid letters in src/world/uv/kit.ts.
Reads every L('text','font',...) or sign text followed by a font letter in src/world/uv and keeps only the characters used there. Fonts are in tools/fonts, all under the SIL Open Font License.
Usage: python tools/make_letters.py   writes src/world/uv/letters.json: font > character > [advance, contours], with the height of a capital as 1."""
import glob, json, re
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import DecomposingRecordingPen
from shapely.geometry import Polygon
from shapely.geometry.polygon import orient
from shapely.ops import unary_union
F = {'o': 'Outfit-Regular', 'O': 'Outfit-Bold', 'w': 'WorkSans-Regular', 'W': 'WorkSans-Bold', 'i': 'Italiana-Regular', 'g': 'Gloock-Regular', 'l': 'LibreBaskerville-Regular', 'B': 'BigShoulders-Bold', 's': 'NothingYouCouldDo-Regular', 'L': 'Lora-BoldItalic', 'e': 'EricaOne-Regular', 'm': 'SmoochSans-Medium'}
def merged(cs):
    """Joins the overlapping strokes some fonts are drawn with into clean outlines: ink clockwise, holes the other way."""
    ink, gap = [], []
    for c in cs:
        q = list(zip(c[::2], c[1::2])); a = sum(p[0] * r[1] - r[0] * p[1] for p, r in zip(q, q[1:] + q[:1])); (ink if a < 0 else gap).append(Polygon(q).buffer(0))
    u = unary_union(ink)
    for h in gap: u = u.difference(h)
    out = []
    for g in getattr(u, 'geoms', [u]):
        if g.area < .0005: continue
        g = orient(g.simplify(.0015), -1)
        for r in [g.exterior, *g.interiors]: out.append([round(v, 3) for p in list(r.coords)[:-1] for v in p])
    return out
use = {}
def need(t, f): use.setdefault(f, set()).update(t.replace(' ', '').replace('|', ''))
src = ''.join(open(p, encoding='utf8').read() for p in glob.glob('src/world/uv/*.ts'))
for a, b, f in re.findall(r"(?:'((?:[^'\\\n]|\\.)*)'|\"([^\"\n]*)\"), ?'([oOwWiglBsLem])'(?=[,)\]])", src): use.setdefault(f, set()).update((a or b).replace('\\', '').replace(' ', '').replace('|', ''))
for l in open('src/world/ud/fronts.ts', encoding='utf8').read().split('FRONTS = `')[1].split('`')[0].split('\n'): # the U District lists its shops one per line: name;share;wall;board;colour;font;options
    if not l or l[0] in '#>': continue
    q = l.split(';'); need(q[0], q[5]); need('OPEN', 'm')
    for o in (q[6] if len(q) > 6 else '').split(','):
        if o[:2] == 't=': need(o[2:], q[5])
        elif o[:2] == 'u=': need(o[2:], 'w')
        elif o[:3] == 'bl=': need(o[3:].split('/')[0], q[5])
for a, b, f in re.findall(r"text\(f, (?:'([^']*)'|\"([^\"]*)\"), '([oOwWiglBsLem])'", ''.join(open(p, encoding='utf8').read() for p in glob.glob('src/world/ud/*.ts'))): need(a or b, f)
out = {}
for f, chars in sorted(use.items()):
    T = TTFont(f'tools/fonts/{F[f]}.ttf'); g, c = T.getGlyphSet(), T.getBestCmap(); q = DecomposingRecordingPen(g); g[c[ord('H')]].draw(q)
    cap = max(p[1] for _, a in q.value for p in a if p); o = out[f] = {'': round(g[c[32]].width / cap, 3)}
    for ch in sorted(chars):
        if ord(ch) not in c: print('no', ch, 'in font', f); continue
        p = DecomposingRecordingPen(g); g[c[ord(ch)]].draw(p); cs, cur, k = [], None, []
        def quad(a, b, e, n):
            for i in range(1, n + 1): t = i / n; k.append(((1 - t) ** 2 * a[0] + 2 * t * (1 - t) * b[0] + t * t * e[0], (1 - t) ** 2 * a[1] + 2 * t * (1 - t) * b[1] + t * t * e[1]))
        def bend(a, b, e): # more points only where the curve turns a lot
            d = abs((b[0] - a[0]) * (e[1] - a[1]) - (b[1] - a[1]) * (e[0] - a[0])) / (((e[0] - a[0]) ** 2 + (e[1] - a[1]) ** 2) ** .5 + 1e-6) / cap; return 1 if d < .012 else 2 if d < .06 else 3
        for op, a in p.value:
            if op == 'moveTo': k = [a[0]]
            elif op == 'lineTo': k.append(a[0])
            elif op == 'curveTo':
                s = k[-1]
                for i in range(1, 4): t = i / 3; k.append(tuple((1 - t) ** 3 * s[j] + 3 * t * (1 - t) ** 2 * a[0][j] + 3 * t * t * (1 - t) * a[1][j] + t ** 3 * a[2][j] for j in (0, 1)))
            elif op == 'qCurveTo':
                pts = list(a)
                if pts[-1] is None: s = tuple((pts[-2][j] + pts[0][j]) / 2 for j in (0, 1)); k = [s]; pts = pts[:-1] + [s]
                for i in range(len(pts) - 1): e = pts[-1] if i == len(pts) - 2 else tuple((pts[i][j] + pts[i + 1][j]) / 2 for j in (0, 1)); quad(k[-1], pts[i], e, bend(k[-1], pts[i], e))
            else:
                r = []
                for x, y in k:
                    v = (round(x / cap, 3), round(y / cap, 3))
                    if not r or abs(v[0] - r[-1][0]) + abs(v[1] - r[-1][1]) > .008: r.append(v)
                if len(r) > 1 and abs(r[0][0] - r[-1][0]) + abs(r[0][1] - r[-1][1]) < .008: r.pop()
                if len(r) > 2: cs.append([n for v in r for n in v])
        o[ch] = [round(g[c[ord(ch)]].width / cap, 3), merged(cs)]
json.dump(out, open('src/world/uv/letters.json', 'w', encoding='utf8'), separators=(',', ':'), ensure_ascii=False)
n = sum(len(k) / 2 for o in out.values() for v in o.values() if isinstance(v, list) for k in v[1]); m = sum(len(v) - 1 for v in out.values()); print(len(out), 'fonts', m, 'letters', round(n / m, 1), 'points each')
