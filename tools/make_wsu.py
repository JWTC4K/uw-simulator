"""Washington State University in Pullman, for the rescue mission: streets, paths, buildings and trees from OpenStreetMap and USGS aerial photographs, ground from the public elevation tiles.
Writes the same kind of 128 m chunks as the rest of the map, at a far corner of the world that nothing else uses.

usage: python tools/make_wsu.py <dir>   with <dir>/wsu.json (Overpass, "out geom") and <dir>/t/ (tiles i_16, i_13, d_14 and d_12, named kind_zoom_x_y)"""
import sys, json, math, os, re, struct
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
from shapely.geometry import Polygon, LineString, Point, box
from shapely.ops import unary_union, polygonize
from shapely.strtree import STRtree

D = sys.argv[1]; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'data')
LAT, LON, CX, CZ, CH = 46.7309, -117.1632, 235, -235, 128                     # the middle of campus, and the chunk its corner sits on
X0, X1, Z0, Z1 = -9, 8, -7, 7                                                  # chunks around the middle
BASE, KY = 680., 111190.; KX = KY * math.cos(math.radians(LAT)); OX, OZ = CX * CH, CZ * CH
loc = lambda la, lo: ((lo - LON) * KX, -(la - LAT) * KY)
hsh = lambda i: (int(i) * 2654435761 >> 7) & 0xffff
num = lambda v, d=None: float(re.match(r'[\d.]+', str(v)).group()) if v and re.match(r'[\d.]+', str(v)) else d


class Tiles:
    """A mosaic of web map tiles that can be read at any local position."""
    def __init__(s, kind, z):
        L = [tuple(map(int, re.findall(r'\d+', f))) for f in os.listdir(f'{D}/t') if f.startswith(f'{kind}_{z}_')]; xs, ys = [l[1] for l in L], [l[2] for l in L]; s.x, s.y, s.n = min(xs), min(ys), 2 ** z
        a = np.zeros(((max(ys) - s.y + 1) * 256, (max(xs) - s.x + 1) * 256, 3), np.uint8)
        for _, x, y in L: a[(y - s.y) * 256:(y - s.y + 1) * 256, (x - s.x) * 256:(x - s.x + 1) * 256] = np.array(Image.open(f'{D}/t/{kind}_{z}_{x}_{y}.' + ('jpg' if kind == 'i' else 'png')).convert('RGB'))
        s.a = a.astype(np.float64); s.c = s.a if kind == 'i' else (s.a[:, :, 0] * 256 + s.a[:, :, 1] + s.a[:, :, 2] / 256 - 32768)[:, :, None]

    def at(s, x, z, order=1):
        la, lo = LAT - z / KY, LON + x / KX; u = ((lo + 180) / 360 * s.n - s.x) * 256 - .5; v = ((1 - np.arcsinh(np.tan(np.radians(la))) / math.pi) / 2 * s.n - s.y) * 256 - .5
        return np.stack([ndi.map_coordinates(s.c[:, :, k], [v, u], order=order, mode='nearest') for k in range(s.c.shape[2])], -1)


def grid(x0, z0, w, h, c): return np.meshgrid(x0 + (np.arange(w) + .5) * c, z0 + (np.arange(h) + .5) * c)


# ---------------- ground: 4 m over campus, 64 m over the hills around it
bx0, bz0, bx1, bz1 = X0 * CH, Z0 * CH, X1 * CH, Z1 * CH; FC, WC = 4, 64
fx0, fz0, fw, fh = bx0 - 64, bz0 - 64, (bx1 - bx0 + 128) // FC, (bz1 - bz0 + 128) // FC; WW = 312; wx0 = wz0 = -WW * WC // 2
fine = ndi.gaussian_filter(Tiles('d', 14).at(*grid(fx0, fz0, fw, fh, FC), order=3)[:, :, 0], 1.1) - BASE
wide = Tiles('d', 12).at(*grid(wx0, wz0, WW, WW, WC))[:, :, 0] - BASE
print('ground', fine.min(), fine.max(), 'hills', wide.min(), wide.max())


def ground(x, z): return float(ndi.map_coordinates(fine, [[(z - fz0) / FC - .5], [(x - fx0) / FC - .5]], order=1, mode='nearest')[0])


# ---------------- map data
E = json.load(open(f'{D}/wsu.json', encoding='utf8'))['elements']; AREA = box(bx0, bz0, bx1, bz1)
line = lambda e: [loc(p['lat'], p['lon']) for p in e['geometry']]


def poly(e):
    if e['type'] == 'way': g = line(e); return Polygon(g).buffer(0) if len(g) > 3 and g[0] == g[-1] else None
    o, i = [[LineString(line(m)) for m in e.get('members', []) if m.get('geometry') and len(m['geometry']) > 1 and m.get('role') == r] for r in ('outer', 'inner')]
    if not o: return None
    P = unary_union(list(polygonize(unary_union(o)))); H = unary_union(list(polygonize(unary_union(i)))) if i else None
    return P.difference(H).buffer(0) if H is not None and not H.is_empty else P.buffer(0)


polys = lambda g: [g] if g.geom_type == 'Polygon' else [q for q in getattr(g, 'geoms', []) if q.geom_type == 'Polygon']
W_ = {'motorway': 13, 'primary': 12.5, 'primary_link': 6, 'secondary': 11.5, 'secondary_link': 6, 'tertiary': 10.5, 'residential': 8.2, 'unclassified': 7.5, 'service': 5, 'footway': 2.2, 'cycleway': 3, 'path': 1.5, 'bridleway': 1.5, 'track': 3, 'pedestrian': 4.5, 'steps': 2.4}; FOOT = ('footway', 'path', 'steps', 'pedestrian', 'cycleway', 'bridleway')


def surf(t, d):
    s = t.get('surface', ''); return 'A' if s == 'asphalt' else 'B' if s in ('paving_stones', 'bricks', 'brick', 'sett') else 'G' if s in ('gravel', 'fine_gravel', 'compacted') else 'D' if s in ('dirt', 'ground', 'unpaved') else 'C' if s in ('wood', 'metal', 'concrete', 'paved') else d


def akind(t):
    s, l, u, n, a = (t.get(k) for k in ('surface', 'leisure', 'landuse', 'natural', 'amenity'))
    if a == 'parking' and t.get('parking') not in ('multi-storey', 'underground', 'rooftop', 'street_side'): return 'P'
    if l == 'pitch': return {'artificial_turf': 'T', 'grass': 'L', 'tartan': 'R', 'clay': 'D'}.get(s) or {'tennis': 'N', 'basketball': 'N', 'american_football': 'T', 'soccer': 'T', 'running': 'R'}.get(t.get('sport', '').split(';')[0], 'L')
    if l == 'track': return 'R'
    if l == 'swimming_pool' or n == 'water': return None
    if l == 'outdoor_seating': return 'C'
    if l == 'playground' or n == 'sand' or u in ('construction', 'farmland'): return 'D'
    if u in ('grass', 'recreation_ground') or l in ('park', 'garden', 'golf_course'): return 'L'
    if u == 'flowerbed' or n in ('scrub', 'grassland'): return 'S'


# Floors where the map has none, and how each building is faced. Most of campus is red brick.
FLOORS = {'Holland Library': 4, 'Terrell Library': 2, 'Johnson Hall': 4, 'Clark Hall': 4, 'Hulbert Hall': 4, 'Fulmer Hall': 5, 'Abelson Hall': 5, 'Todd Hall': 4, 'Carpenter Hall': 4, 'Daggy Hall': 4, 'Dana Hall': 3, 'Sloan Hall': 4, 'Bustad Hall': 4, 'VeterinaryTeaching Hospital': 3, 'McCoy': 3, 'Wegner Hall': 4, 'Johnson Tower': 8, 'Fine Arts Building': 6, 'Information Technology Building': 4, 'Regents Hall': 5, 'Streit Residence Hall': 6, 'Perham Residence Hall': 6, 'Scott-Coman Hall': 4, 'Global Scholars Hall': 5, 'Olympia Avenue Student Housing': 5, 'McEachern South': 5, 'Orton Hall': 12, 'Rogers Hall': 12, 'Physical Education Building': 3, 'Bohler Athletic Complex': 3, 'Hollingbery Field House': 3, 'Smith Gym': 3, 'Football Operations Building': 5, 'Eastlick Hall': 5, 'Engineering Teaching Research Laboratory': 3, 'French Administration Building': 4, 'Lighty Student Services': 4, 'Kruegel Hall': 3, 'Veterinary & Biomedical Research Building': 4, 'Indoor Practice Facility': 3, 'Food Quality Building': 3, 'L.J. Smith Hall': 3, 'Jordan Schnitzer Museum of Art': 2, 'Commons': 2, 'College Avenue Steam Plant': 3}
RED = ['#8a4636', '#96503d', '#7d3f31', '#9c5b45', '#8f4a3a']; HOUSE = ['#8fa0a6', '#c9c3b2', '#6d7f72', '#b9a488', '#7a5f52', '#dcd8cc', '#556573', '#a77b5d', '#e3dccb', '#b0b7b5']


def style(n, t, A, f, h):
    k = t.get('building', 'yes'); l = n.lower(); g = lambda *q: any(a in l for a in q)
    if g('martin stadium'): return 'concrete', '#a7a29a'
    if g('beasley'): return 'concrete', '#b3a996'
    if g('bryan hall', 'thompson hall', 'college hall', 'stevens hall', 'wilmer', 'mccroskey', 'duncan dunn', 'honors hall', 'van doren', 'carpenter', 'stimson', 'waller', 'morrill', 'troy', 'steam plant'): return 'roman', RED[h % 5]
    if g('holland', 'commons', 'hulbert', 'smith gym', 'bohler', 'physical education'): return 'tudor', RED[h % 5]
    if g('hollingbery', 'indoor', 'batting', 'field house'): return 'sport', '#8d5a48'
    if g('terrell', 'compton', 'museum', 'smith center', 'spark', 'global scholars', 'floyd'): return 'glass' if g('museum', 'spark', 'terrell') else 'brickglass', '#8e2f36' if g('museum') else RED[h % 5]
    if g('webster', 'johnson tower', 'owen', 'fine arts', 'french', 'orton', 'rogers', 'stephenson'): return 'precast' if f > 9 and not g('webster') else 'concrete', '#b7a58f' if f > 9 else '#b9afa0'
    if g('paccar', 'biotech', 'biosciences', 'biomedical', 'life sciences', 'food quality', 'animal health', 'student recreation', 'football operations', 'visitor'): return 'brickmod', RED[h % 5]
    if k == 'greenhouse' or g('greenhouse', 'growth'): return 'glass', '#c6d2d0'
    if k == 'university': return ('ribbon' if h % 3 == 0 else 'brickmod'), RED[h % 5]
    if k in ('dormitory', 'sports_hall'): return 'brick', RED[h % 5]
    if k == 'church': return 'stone', '#b7a68a'
    if k in ('apartments', 'residential', 'hotel'): return ('panel', HOUSE[h % 10]) if h % 3 == 0 else ('brick', RED[h % 5])
    if k in ('retail', 'commercial') or 'shop' in t or t.get('amenity') in ('restaurant', 'cafe', 'bank', 'fast_food', 'pub', 'bar'): return 'store', RED[h % 5]
    if k in ('industrial', 'garage', 'roof', 'shed'): return 'industrial' if A > 120 else 'shed', '#9b9a92'
    if k in ('house', 'detached') or A < 330: return 'house', HOUSE[h % 10]
    return ('brick', RED[h % 5]) if h % 2 else ('brickmod', '#a87d66')


R1 = lambda v: round(float(v), 1); R2 = lambda v: round(float(v), 2)
ring = lambda r, ox=OX, oz=OZ: [R2(v + o) for p in list(r.coords)[:-1] for v, o in zip(p, (ox, oz))]
B, areas, roads, names = [], [], [], []
for e in E:
    t = e.get('tags', {})
    if t.get('building', 'no') != 'no' and e['type'] != 'node':
        P = poly(e)
        for P in polys(P) if P else []:
            P = P.simplify(.15)
            if P.geom_type != 'Polygon' or P.area < 12 or not AREA.buffer(-3).contains(P): continue
            B.append(dict(P=P, t=t, n=t.get('name', ''), id=e['id']))
    elif t.get('highway') in W_ and e['type'] == 'way' and t.get('tunnel') != 'yes':
        g = line(e); hw = t['highway']
        if t.get('area') == 'yes' and g[0] == g[-1] and len(g) > 3: areas.append((surf(t, 'B' if hw == 'pedestrian' else 'C'), Polygon(g).buffer(0), t)); continue
        la = num(t.get('lanes'), 0); wd = num(t.get('width')) or (max(la * 3.35 + (2.2 if hw in ('residential', 'tertiary', 'secondary') else .8), W_[hw] * .62) if la else W_[hw]); sv = t.get('service')
        wd = 6 if sv == 'parking_aisle' else 3.2 if sv == 'driveway' else 3 if t.get('footway') == 'crossing' else wd; one = t.get('oneway') == 'yes'
        roads.append(dict(g=g, k=surf(t, 'C' if hw in FOOT and hw != 'cycleway' else 'A'), c=hw[:3], w=round(min(wd, 20), 1), o=one, la=int(la or (1 if one else 2)), x=t.get('footway') == 'crossing', sv=sv and sv[:3], foot=hw in FOOT))
    elif e['type'] != 'node':
        k = akind(t); P = poly(e) if k else None
        if P and not P.is_empty: areas.append((k, P, t))
seen = STRtree([b['P'] for b in B]); drop = set()                              # parts drawn on top of a whole building
for i, b in enumerate(B):
    for j in seen.query(b['P']):
        if j != i and j not in drop and i not in drop and b['P'].intersection(B[j]['P']).area > .6 * min(b['P'].area, B[j]['P'].area): drop.add(i if b['P'].area < B[j]['P'].area else int(j))
B = [b for i, b in enumerate(B) if i not in drop]; print('buildings', len(B), 'roads', len(roads), 'areas', len(areas))
foot = STRtree([LineString(r['g']) for r in roads]); fl = [LineString(r['g']) for r in roads]; bt = STRtree([b['P'] for b in B]); near = {}
for i, b in enumerate(B):
    P, t, n = b['P'], b['t'], b['n']; A = P.area; h = hsh(b['id']); k = t.get('building', 'yes'); gs = [ground(x, z) for x, z in P.exterior.coords]; lo, hi = min(gs), max(gs)
    small = k in ('house', 'detached') or (k == 'yes' and A < 330 and not n); f = int(num(t.get('building:levels')) or FLOORS.get(n) or (2 if small else 3 if k in ('university', 'dormitory', 'apartments', 'residential') else 1 if A < 700 else 2))
    s, c = style(n, t, A, f, h); fh_ = {'house': 2.9, 'panel': 3.1, 'brick': 3.1, 'precast': 3., 'sport': 4.6}.get(s, 3.9); e = f * fh_ + .6 + min(hi - lo, 3.5) * .6
    r = P.minimum_rotated_rectangle; roof = {'t': 'f', 'u': []}; top = e; q = list(r.exterior.coords); w, l = math.dist(q[0], q[1]), math.dist(q[1], q[2]); a = math.atan2(q[1][1] - q[0][1], q[1][0] - q[0][0])
    if l > w: w, l, a = l, w, math.atan2(q[2][1] - q[1][1], q[2][0] - q[1][0])
    if (small or s in ('roman', 'stone') or t.get('roof:shape') in ('gabled', 'hipped') or (k in ('apartments', 'residential') and f < 4)) and A / r.area > .74 and l < 24:
        top = e + l * (.3 if s != 'stone' else .55); roof = {'t': 'g', 'r': [[round(v, 3) for v in (r.centroid.x + OX, r.centroid.y + OZ, w, l, a, top)] + [int(s == 'roman' or t.get('roof:shape') == 'hipped')]]}
    best = None
    cs = list(P.exterior.coords)
    for u, v in zip(cs, cs[1:]):
        L = math.dist(u, v)
        if L < 2.4: continue
        m = ((u[0] + v[0]) / 2, (u[1] + v[1]) / 2); N = ((v[1] - u[1]) / L, -(v[0] - u[0]) / L)
        if P.contains(Point(m[0] + N[0] * .2, m[1] + N[1] * .2)): N = (-N[0], -N[1])
        o = Point(m[0] + N[0] * 2, m[1] + N[1] * 2)
        if any(B[j]['P'].contains(o) for j in bt.query(o)): continue
        d = fl[foot.nearest(o)].distance(o) - min(L, 30) * .35 + abs(ground(*m) - lo) * 1.5
        if best is None or d < best[0]: best = (d, m[0] + OX, m[1] + OZ, *N)
    o = dict(i=200000 + i, p=ring(P.exterior), g=R2(lo), gm=R2(hi), e=R2(e), tp=R2(top), r=roof, s=s, c=c, rc='#5c4a42' if s == 'roman' else '#4a504f' if roof['t'] == 'g' else '#8c8a84', f=f)
    if P.interiors: o['h'] = [ring(q) for q in P.interiors if Polygon(q).area > 6]
    if best and 'martin' not in n.lower(): o['en'] = [[round(v, 3) for v in best[1:]] + [1]]
    b['o'] = o
    if n and not re.search(r'Village|Building [A-Z]|Apart', n): c_ = P.representative_point(); names.append(dict(n=n, x=R1(c_.x + OX), z=R1(c_.y + OZ), h=R1(lo + e)))

# ---------------- trees: dark green crowns in the photograph that stand on open ground, and not inside Martin Stadium (the box)
PX = 1.6; pw, ph = int((bx1 - bx0) / PX), int((bz1 - bz0) / PX); im = Tiles('i', 16).at(*grid(bx0, bz0, pw, ph, PX)); r, g, b_ = (ndi.gaussian_filter(im[:, :, k], .7) for k in range(3)); lum = r * .3 + g * .59 + b_ * .11
score = (g - (r + b_) / 2) * 1.2 + (96 - lum) * .55; raw = im @ [.3, .59, .11]; rough = np.sqrt(np.maximum(ndi.uniform_filter(raw ** 2, 7) - ndi.uniform_filter(raw, 7) ** 2, 0)); mx = (ndi.maximum_filter(score, 5) == score) & (score > 16) & (lum < 84) & (g > r + 1) & (g > b_ - 2) & (rough > 8); zz, xx = np.where(mx)
solid = unary_union([b['P'].buffer(2.2) for b in B] + [LineString(r['g']).buffer(r['w'] / 2 + .9) for r in roads] + [P for k, P, t in areas if k in 'TNRP' or t.get('leisure') in ('pitch', 'track', 'stadium')] + [box(125, -170, 305, -40)]); from shapely.prepared import prep
sp = prep(solid); T, cell = [], {}
for i in np.argsort(-score[zz, xx]):
    x, z = bx0 + (xx[i] + .5) * PX, bz0 + (zz[i] + .5) * PX; c = (int(x // 6), int(z // 6))
    if any(math.hypot(x - q[0], z - q[1]) < 6.4 for a in (-1, 0, 1) for d in (-1, 0, 1) for q in cell.get((c[0] + a, c[1] + d), ())) or sp.contains(Point(x, z)): continue
    H = hsh(int(x * 7) * 5003 + int(z * 7)); con = lum[zz[i], xx[i]] < 60 and H % 7 < 4; ht = (9 if con else 7) + H % 100 / (11 if con else 16); q = (x, z, ht, int(con), ht * (.2 if con else .3)); T.append(q); cell.setdefault(c, []).append(q)
print('trees', len(T))

# ---------------- lamps along the streets, and the files
LA = []
for rd in roads:
    if rd['foot'] and rd['c'] != 'ped' or rd['sv'] in ('dri', 'par', 'all'): continue
    L = LineString(rd['g']); n = int(L.length // 34)
    for k in range(n):
        s = (k + .5) * L.length / n; p, q = L.interpolate(s), L.interpolate(min(s + .5, L.length)); d = math.hypot(q.x - p.x, q.y - p.y) or 1; sd = 1 if k % 2 else -1; x, z = p.x - (q.y - p.y) / d * sd * (rd['w'] / 2 + .9), p.y + (q.x - p.x) / d * sd * (rd['w'] / 2 + .9)
        if any(math.hypot(x - a[0], z - a[1]) < 14 for a in LA) or any(fl[j].distance(Point(x, z)) < roads[j]['w'] / 2 and not roads[j]['foot'] for j in foot.query(Point(x, z).buffer(1))) or any(B[j]['P'].buffer(.6).contains(Point(x, z)) for j in bt.query(Point(x, z).buffer(1))): continue
        LA.append((x, z, math.atan2(p.x - x, p.y - z)))
out = os.path.join(OUT, 'c'); total = 0; ch = []
flat = lambda g: [R2(v + o) for p in g for v, o in zip(p[:2], (OX, OZ))]
for cx in range(X0, X1):
    for cz in range(Z0, Z1):
        C = box(cx * CH, cz * CH, (cx + 1) * CH, (cz + 1) * CH); K = C.buffer(12, join_style=2); d = {}
        own = [b['o'] for b in B if C.contains(b['P'].representative_point())]; far = [dict(b['o'], bg=1) for b in []]
        if own: d['b'] = own
        rr = []
        for rd, l in zip(roads, fl):
            if not l.intersects(K): continue
            if rd['x']: parts = [l] if C.buffer(6).intersects(l) else []
            else: q = l.intersection(K); parts = [q] if q.geom_type == 'LineString' else [a for a in getattr(q, 'geoms', []) if a.geom_type == 'LineString']
            for q in parts:
                if q.length < .3: continue
                o = dict(k=rd['k'], c=rd['c'], w=rd['w'], p=flat(q.coords))
                if rd['x']: o['x'] = 1
                if rd['o']: o['o'] = 1
                if not rd['foot']: o['la'] = rd['la']
                if rd['sv']: o['sv'] = rd['sv']
                rr.append(o)
        if rr: d['r'] = rr
        aa = [dict(k='L', p=ring(K.exterior))]
        for k, P, t in sorted(areas, key=lambda a: -a[1].area):
            if not P.intersects(K): continue
            for q in polys(P.intersection(K)):
                if q.area < 2: continue
                o = dict(k=k, p=[R1(v) for v in ring(q.exterior)])
                if q.interiors: o['h'] = [[R1(v) for v in ring(i)] for i in q.interiors]
                if t.get('leisure') == 'pitch' and k in 'TLN': o['sp'] = t.get('sport', '').split(';')[0]; o['fr'] = flat(list(P.minimum_rotated_rectangle.exterior.coords)[:4])
                aa.append(o)
        d['a'] = aa
        tt = [v for q in T if C.contains(Point(q[0], q[1])) for v in (R1(q[0] + OX), R1(q[1] + OZ), R1(q[2]), q[3], R1(q[4]))]
        if tt: d['t'] = tt
        pp = [['streetlamp', R1(x + OX), R1(z + OZ), R2(a)] for x, z, a in LA if C.contains(Point(x, z))]
        if pp: d['p'] = pp
        s = json.dumps(d, separators=(',', ':')); total += len(s); ch.append([CX + cx, CZ + cz]); open(os.path.join(out, f'{CX + cx}_{CZ + cz}.json'), 'w').write(s)


def pack(a, w):
    """The packed grid of server/grid.js."""
    a = a.astype(np.int64).reshape(-1, w); p = np.pad(a, ((1, 0), (1, 0))); r = ((a - (p[1:, :-1] + p[:-1, 1:] - p[:-1, :-1])) & 0xffff).ravel(); return struct.pack('<III', 0x31505755, w, r.size) + (r & 255).astype(np.uint8).tobytes() + (r >> 8).astype(np.uint8).tobytes()


hs = .02; mn = float(min(fine.min(), wide.min())); q = lambda a: np.round((a - mn) / hs).clip(0, 65535)
open(os.path.join(OUT, 'wsu.bin'), 'wb').write(pack(q(fine), fw)); open(os.path.join(OUT, 'wsu_hills.bin'), 'wb').write(pack(q(wide), WW))
json.dump(dict(x=OX, z=OZ, fine=dict(x0=fx0 + OX, z0=fz0 + OZ, w=fw, h=fh, cell=FC, hmin=mn, hs=hs), hills=dict(x0=wx0 + OX, z0=wz0 + OZ, w=WW, h=WW, cell=WC, hmin=mn, hs=hs), box=[bx0 + OX, bz0 + OZ, bx1 + OX, bz1 + OZ], chunks=ch, names=names), open(os.path.join(OUT, 'wsu.json'), 'w'), separators=(',', ':'))
for b in B:                                                                     # emblems on roofs and turf are left out of the photograph
    if b['n'] in ('Beasley Coliseum', 'Martin Stadium'):
        x0, z0, x1, z1 = b['P'].bounds if b['n'][0] == 'B' else b['P'].interiors[0].bounds; i0, i1, j0, j1 = (int((v - o) / PX) for v, o in ((x0, bx0), (x1, bx0), (z0, bz0), (z1, bz0))); q = im[j0:j1, i0:i1]; gx, gz = grid(x0, z0, i1 - i0, j1 - j0, PX)
        from shapely import contains_xy
        m = contains_xy(b['P'].buffer(1) if b['n'][0] == 'B' else Polygon(b['P'].interiors[0]), gx, gz); q[m] = np.median(q[m], 0) + np.random.default_rng(1).normal(0, 2, (int(m.sum()), 1))
Image.fromarray(im.clip(0, 255).astype(np.uint8)).save(os.path.join(OUT, 'wsu_near.jpg'), quality=80); n = 1600; Image.fromarray(Tiles('i', 13).at(*grid(wx0, wz0, n, n, WW * WC / n)).clip(0, 255).astype(np.uint8)).save(os.path.join(OUT, 'wsu_far.jpg'), quality=78)
print('chunks', len(ch), total // 1024, 'KB', 'lamps', len(LA), 'names', len(names))
for n in ('Martin Stadium', 'Beasley Coliseum', 'Bryan Hall'):
    b = next(b for b in B if b['n'] == n); print(n, b['o']['i'], [round(v) for v in b['P'].bounds], round(b['P'].area), len(b['P'].interiors), b['o']['g'], b['o']['gm'])
