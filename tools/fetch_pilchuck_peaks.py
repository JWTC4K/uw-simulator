"""Downloads and bakes the three volcanoes on the horizon of Mount Pilchuck: Rainier, Baker and Glacier Peak. USGS 3DEP elevation (public domain), 257 by 257 samples each.
Usage: python -I tools/fetch_pilchuck_peaks.py <cache>
Writes public/data/pilchuck_peaks.json and public/data/pilchuck_peaks.bin (heights, one peak after the other)."""
import sys, os, site, json, time, io, urllib.request, urllib.parse
sys.path.append(site.getusersitepackages())
import numpy as np, tifffile
C = sys.argv[1]; os.makedirs(C, exist_ok=True)
UA = {'User-Agent': 'uw-sim-data-fetch/0.1'}; EX, NY, N = 552140, 5278520, 257
PEAKS = [('Mount Rainier', 42359, 88956, 96), ('Mount Baker', 34956, -124802, 84), ('Glacier Peak', 88246, -52005, 72)]
out, meta = [], []
for n, x, z, cell in PEAKS:
    h = N * cell / 2; f = f"{C}/{n.replace(' ', '_')}.tif"
    u = 'https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/exportImage?' + urllib.parse.urlencode({'bbox': f'{x + EX - h},{NY - z - h},{x + EX + h},{NY - z + h}', 'bboxSR': 32610, 'imageSR': 32610, 'size': f'{N},{N}', 'format': 'tiff', 'pixelType': 'F32', 'noDataInterpretation': 'esriNoDataMatchAny', 'interpolation': 'RSP_BilinearInterpolation', 'f': 'image'})
    for k in range(5):
        try:
            b = open(f, 'rb').read() if os.path.exists(f) else urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=200).read()
            d = tifffile.imread(io.BytesIO(b)).astype(np.float32); open(f, 'wb').write(b); break
        except Exception as e: print('retry', n, str(e)[:90], flush=True); time.sleep(8 * (k + 1))
    else: raise SystemExit('no elevation for ' + n)
    d[~np.isfinite(d) | (d < -100)] = 0; lo, hs = float(d.min()), (float(d.max()) - float(d.min())) / 65535; j, i = np.unravel_index(d.argmax(), d.shape)
    print(n, float(d.min()), float(d.max()), 'top at', i, j, flush=True); out.append(np.round((d - lo) / hs).astype('<u2').tobytes()); meta.append({'n': n, 'x': x, 'z': z, 'cell': cell, 'lo': round(lo, 2), 'hs': hs})
open('public/data/pilchuck_peaks.bin', 'wb').write(b''.join(out)); json.dump({'w': N, 'peaks': meta, 'src': 'USGS 3DEP (public domain)'}, open('public/data/pilchuck_peaks.json', 'w'), separators=(',', ':'))
