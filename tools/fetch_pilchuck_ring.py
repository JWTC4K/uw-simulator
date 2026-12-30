"""Downloads and bakes the country around Mount Pilchuck: the real Cascades you see from the trail and the lookout (Three Fingers, Big Four, Vesper, Whitehorse, the Stillaguamish valley).
USGS 3DEP elevation (public domain) at 48 m and USGS aerial photographs (public domain) for its colours, over a 36 km square centred on the survey box of public/data/pilchuck.json.
Usage: python -I tools/fetch_pilchuck_ring.py <cache>   (run tools/fetch_pilchuck.py first)
Writes public/data/pilchuck_ring.json, public/data/pilchuck_ring.bin (heights) and public/data/pilchuck_ring.jpg (ground colours)."""
import sys, os, site, json, math, time, io, urllib.request, urllib.parse
sys.path.append(site.getusersitepackages())
import numpy as np, tifffile, cv2
from pyproj import Transformer
C = sys.argv[1]; os.makedirs(C, exist_ok=True)
UA = {'User-Agent': 'uw-sim-data-fetch/0.1'}; EX, NY = 552140, 5278520
inv = Transformer.from_crs(32610, 4326, always_xy=True)
def get(u, f, tries=6):
    if os.path.exists(f): return open(f, 'rb').read()
    for k in range(tries):
        try: b = urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=200).read(); break
        except Exception as e: print('retry', k, str(e)[:80], flush=True); time.sleep(10 * (k + 1))
    else: raise SystemExit('failed ' + u[:90])
    open(f + '.tmp', 'wb').write(b); os.replace(f + '.tmp', f); return b

box = json.load(open('public/data/pilchuck.json'))
cx = box['x0'] + (box['w'] - 1) * box['cell'] / 2; cz = box['z0'] + (box['h'] - 1) * box['cell'] / 2
CELL, N = 48, 751; half = (N - 1) * CELL / 2
x0, z0 = math.floor(cx - half), math.floor(cz - half); x1, z1 = x0 + (N - 1) * CELL, z0 + (N - 1) * CELL
print('ring', x0, z0, x1, z1, N, flush=True)

# 3DEP straight onto the game grid: one pixel per sample, pixel centres on the grid points
E0, E1, N0, N1 = x0 + EX - CELL / 2, x1 + EX + CELL / 2, NY - z1 - CELL / 2, NY - z0 + CELL / 2
f = C + '/pilchuck_ring_dem.tif'; dem = None
for k in range(4):
    u = 'https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/exportImage?' + urllib.parse.urlencode({'bbox': f'{E0},{N0},{E1},{N1}', 'bboxSR': 32610, 'imageSR': 32610, 'size': f'{N},{N}', 'format': 'tiff', 'pixelType': 'F32', 'noDataInterpretation': 'esriNoDataMatchAny', 'interpolation': 'RSP_BilinearInterpolation', 'f': 'image'})
    b = get(u, f)
    try: dem = tifffile.imread(io.BytesIO(b)).astype(np.float32); break
    except Exception as e: print('dem', e, b[:200], flush=True); os.remove(f); time.sleep(15)
if dem is None or dem.shape != (N, N): raise SystemExit('no elevation ' + str(None if dem is None else dem.shape))
dem[~np.isfinite(dem) | (dem < -100)] = 0  # row 0 is the north edge, as in the game (z grows south)
print('dem', float(dem.min()), float(dem.max()), flush=True)
lo, hs = float(dem.min()) - 1, (float(dem.max()) - float(dem.min()) + 2) / 65535
open('public/data/pilchuck_ring.bin', 'wb').write(np.round((dem - lo) / hs).astype('<u2').tobytes())

# aerial photograph, zoom 13 (about 13 m a pixel here), resampled to 3072 pixels over the square
Z = 13; n2 = 2 ** Z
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
S = 3072; mx = np.zeros((S, S), np.float32); my = np.zeros((S, S), np.float32)
gx = x0 + (np.arange(S) + .5) / S * (x1 - x0)
for r in range(S):
    gz = z0 + (r + .5) / S * (z1 - z0); lon, lat = inv.transform(gx + EX, np.full(S, NY - gz))
    a, b = tile(np.asarray(lon), np.asarray(lat)); mx[r] = (np.asarray(a) - tx0) * 256; my[r] = (np.asarray(b) - ty0) * 256
img = cv2.remap(big, mx, my, cv2.INTER_LINEAR)
cv2.imwrite('public/data/pilchuck_ring.jpg', img, [cv2.IMWRITE_JPEG_QUALITY, 84])
json.dump({'x0': x0, 'z0': z0, 'cell': CELL, 'w': N, 'h': N, 'lo': lo, 'hs': hs, 'src': 'USGS 3DEP and USGS imagery (public domain)'}, open('public/data/pilchuck_ring.json', 'w'), separators=(',', ':'))
print('done', flush=True)
