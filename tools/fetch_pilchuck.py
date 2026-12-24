"""Downloads and bakes Mount Pilchuck for the Peaks and Professors mission: OpenStreetMap (Overpass) for Trail #700, the trailhead parking, the road up, the scree fields and the fire lookout;
USGS 3DEP elevation (public domain) for the ground; USGS aerial photographs (public domain) for its colours.
Everything is placed in the game's own frame (x = UTM 10N easting - 552140, z = -(northing - 5278520)), so the far relief around it shows Rainier, Baker and the Sound where they really are.
Usage: python -I tools/fetch_pilchuck.py <cache>
Writes public/data/pilchuck.json, public/data/pilchuck.bin (heights) and public/data/pilchuck.jpg (ground colours)."""
import sys, os, site, json, math, time, io, struct, urllib.request, urllib.parse
sys.path.append(site.getusersitepackages())
import numpy as np, tifffile, cv2
from pyproj import Transformer
C = sys.argv[1]; os.makedirs(C, exist_ok=True)
UA = {'User-Agent': 'uw-sim-data-fetch/0.1'}; EX, NY = 552140, 5278520
fwd = Transformer.from_crs(4326, 32610, always_xy=True); inv = Transformer.from_crs(32610, 4326, always_xy=True)
def get(u, f, data=None, tries=6):
    if os.path.exists(f): return open(f, 'rb').read()
    for k in range(tries):
        try: b = urllib.request.urlopen(urllib.request.Request(u, data=data, headers=UA), timeout=200).read(); break
        except Exception as e: print('retry', k, str(e)[:80], flush=True); time.sleep(10 * (k + 1))
    else: raise SystemExit('failed ' + u[:90])
    open(f + '.tmp', 'wb').write(b); os.replace(f + '.tmp', f); return b
def xz(lon, lat): e, n = fwd.transform(lon, lat); return round(e - EX, 2), round(-(n - NY), 2)

# ---------------- map data
Q = '''[out:json][timeout:90];(
way(37583693);way(128121534);way(227614387);way(573250181);way(1462921031);way(1232300076);
way["natural"~"scree|bare_rock|cliff"](48.048,-121.83,48.078,-121.78);
node(348999742););out geom tags;'''
OVER = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter']
raw = None
for u in OVER:
    try: raw = get(u, C + '/pilchuck_osm.json', urllib.parse.urlencode({'data': Q}).encode()); json.loads(raw); break
    except Exception as e:
        print('overpass', u, e, flush=True)
        if os.path.exists(C + '/pilchuck_osm.json'): os.remove(C + '/pilchuck_osm.json')
osm = json.loads(raw)['elements']; W = {e['id']: e for e in osm}
line = lambda e: [xz(g['lon'], g['lat']) for g in e['geometry']]
trail = line(W[37583693]); park = line(W[128121534]); look = line(W[227614387]); road = line(W[573250181])
# Forest Road 4220 is mapped in three ways: the long climb from the highway, a bridge, and the last stretch up to the trailhead
for wid in (1462921031, 1232300076):
    w = line(W[wid]); ends = [(math.dist(road[-1], w[0]), 0), (math.dist(road[-1], w[-1]), 1), (math.dist(road[0], w[0]), 2), (math.dist(road[0], w[-1]), 3)]; k = min(ends)[1]
    if k == 0: road += w[1:]
    elif k == 1: road += w[::-1][1:]
    elif k == 2: road = w[::-1][:-1] + road
    else: road = w[:-1] + road
peak = next(e for e in osm if e['type'] == 'node'); px, pz = xz(peak['lon'], peak['lat'])
rock = [{'k': e['tags']['natural'], 'p': line(e)} for e in osm if e['type'] == 'way' and e.get('tags', {}).get('natural') in ('scree', 'bare_rock', 'cliff')]
# the trail runs from the parking lot to the lookout
if math.dist(trail[0], (px, pz)) < math.dist(trail[-1], (px, pz)): trail.reverse()
# the end of the road nearest the parking lot is where the drive arrives
pc = np.mean(park, axis=0)
if math.dist(road[0], pc) < math.dist(road[-1], pc): road.reverse()

# ---------------- the box: the trail, the lot and the last stretch of road, with room around them
near = [q for q in road if math.dist(q, pc) < 1200]
pts = np.array(trail + park + look + near); M = 600; CELL = 4
x0 = math.floor((pts[:, 0].min() - M) / 32) * 32; z0 = math.floor((pts[:, 1].min() - M) / 32) * 32
x1 = math.ceil((pts[:, 0].max() + M) / 32) * 32; z1 = math.ceil((pts[:, 1].max() + M) / 32) * 32
w, h = int((x1 - x0) / CELL) + 1, int((z1 - z0) / CELL) + 1
print('box', x0, z0, x1, z1, w, h, flush=True)
# 3DEP: the best survey there is for each spot, resampled to 2 m in UTM 10N
E0, E1, N0, N1 = x0 + EX - CELL, x1 + EX + CELL, NY - z1 - CELL, NY - z0 + CELL; R2 = 2
iw, ih = int((E1 - E0) / R2), int((N1 - N0) / R2)
dem = None; f = C + '/pilchuck_dem.tif'
for k in range(4):
    u = 'https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/exportImage?' + urllib.parse.urlencode({'bbox': f'{E0},{N0},{E1},{N1}', 'bboxSR': 32610, 'imageSR': 32610, 'size': f'{iw},{ih}', 'format': 'tiff', 'pixelType': 'F32', 'noDataInterpretation': 'esriNoDataMatchAny', 'interpolation': 'RSP_BilinearInterpolation', 'f': 'image'})
    b = get(u, f)
    try: dem = tifffile.imread(io.BytesIO(b)).astype(np.float32); break
    except Exception as e: print('dem', e, b[:200], flush=True); os.remove(f); time.sleep(15)
if dem is None: raise SystemExit('no elevation')
print('dem', dem.shape, float(dem.min()), float(dem.max()), flush=True)
# sample the game grid: column i is x0 + i*CELL, row j is z0 + j*CELL (z grows south)
H = np.zeros((h, w), np.float32)
for j in range(h):
    n = NY - (z0 + j * CELL); r = (N1 - n) / R2 - .5
    c = (x0 + np.arange(w) * CELL + EX - E0) / R2 - .5
    H[j] = cv2.remap(dem, c.astype(np.float32)[None, :], np.full((1, w), r, np.float32), cv2.INTER_LINEAR)[0]
lx, lz = np.mean(look, axis=0); print('peak', px, pz, 'lookout', lx, lz, flush=True)
lo, hs = float(H.min()) - 1, (float(H.max()) - float(H.min()) + 2) / 65535
open('public/data/pilchuck.bin', 'wb').write(np.round((H - lo) / hs).astype('<u2').tobytes())

# ---------------- aerial photograph for the ground colours, 2048 pixels over the box
Z = 16; n2 = 2 ** Z
def tile(lon, lat): return (np.asarray(lon) + 180) / 360 * n2, (1 - np.arcsinh(np.tan(np.radians(lat))) / math.pi) / 2 * n2
cn = [inv.transform(x + EX, NY - z) for x in (x0, x1) for z in (z0, z1)]; T = [tuple(map(float, tile(*q))) for q in cn]
tx0, tx1 = int(min(t[0] for t in T)), int(max(t[0] for t in T)); ty0, ty1 = int(min(t[1] for t in T)), int(max(t[1] for t in T))
os.makedirs(C + '/pilchuck_img', exist_ok=True)
big = np.zeros(((ty1 - ty0 + 1) * 256, (tx1 - tx0 + 1) * 256, 3), np.uint8)
for tx in range(tx0, tx1 + 1):
    for ty in range(ty0, ty1 + 1):
        b = get(f'https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{Z}/{ty}/{tx}', f'{C}/pilchuck_img/{Z}_{tx}_{ty}.jpg')
        im = cv2.imdecode(np.frombuffer(b, np.uint8), cv2.IMREAD_COLOR)
        if im is not None: big[(ty - ty0) * 256:(ty - ty0 + 1) * 256, (tx - tx0) * 256:(tx - tx0 + 1) * 256] = im
S = 2048; mx = np.zeros((S, S), np.float32); my = np.zeros((S, S), np.float32)
gx = x0 + (np.arange(S) + .5) / S * (x1 - x0)
for r in range(S):
    gz = z0 + (r + .5) / S * (z1 - z0); lon, lat = inv.transform(gx + EX, np.full(S, NY - gz))
    a, b = tile(np.asarray(lon), np.asarray(lat)); mx[r] = (np.asarray(a) - tx0) * 256; my[r] = (np.asarray(b) - ty0) * 256
img = cv2.remap(big, mx, my, cv2.INTER_LINEAR)
cv2.imwrite('public/data/pilchuck.jpg', img, [cv2.IMWRITE_JPEG_QUALITY, 86])

json.dump({'x0': x0, 'z0': z0, 'cell': CELL, 'w': w, 'h': h, 'lo': lo, 'hs': hs, 'trail': trail, 'park': park, 'look': look, 'road': road, 'peak': [px, pz], 'rock': rock,
           'src': 'OpenStreetMap contributors (ODbL), USGS 3DEP and USGS imagery (public domain)'}, open('public/data/pilchuck.json', 'w'), separators=(',', ':'))
print('done', len(trail), 'trail points', len(rock), 'rock areas', flush=True)
