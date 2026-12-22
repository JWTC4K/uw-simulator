"""Applies checked facade types and wall colours (tools/looks.json) to the chunk data and writes docs/BUILDINGS.md. Run after process.py. Safe to re-run."""
import json, glob
L = json.load(open('tools/looks.json')); R = json.load(open('public/data/registry.json', encoding='utf8')); I = {b['i']: L[b['name']] for b in R if b['name'] in L}; I.update({b['i']: {'s': 'timber', 'c': '#8a6a4c', 'photo': 0} for b in R if 'Intellectual House' in b['name']}); I.update({int(k[1:]): v for k, v in L.items() if k[0] == '#'}); n = 0
# A look may carry 'roof': 'flat' where the lidar predates the building and guessed a pitched roof.
# A look may carry 'st': overrides of its base style 's' (bay, w, sill, h, mx, my, inset, arch, store, frame, trim, mat).
# Each becomes its own facade style, named after the look, in src/world/styles.json, which src/world/spec.ts reads.
ST = {}; I = {i: dict(v) for i, v in I.items()}
for i, v in I.items():
    if 'st' in v: k = 'L%d' % i; ST[k] = {'base': v['s'], **v['st']}; v['s'] = k
json.dump(ST, open('src/world/styles.json', 'w'), indent=1, sort_keys=True)
for f in glob.glob('public/data/c/*.json'):
    d = json.load(open(f, encoding='utf8')); h = False
    for b in d.get('b', []):
        if b['i'] in I: b['s'], b['c'] = I[b['i']]['s'], I[b['i']]['c']; b.update({k: I[b['i']][k] for k in ('rc', 'f') if k in I[b['i']]}); b.update({'r': {'t': 'f', 'u': []}} if I[b['i']].get('roof') == 'flat' else {}); n += 1; h = True
    if h: json.dump(d, open(f, 'w', encoding='utf8'), separators=(',', ':'), ensure_ascii=False)
print('looks', len(L), 'applied', n, 'unmatched', [k for k in L if k[0] != '#' and k not in {b['name'] for b in R}])
v = [b for b in R if b['named']]; a = [b['name'] for b in v if I.get(b['i'], {}).get('photo')]; c = [b['name'] for b in v if b['i'] in I and not I[b['i']]['photo']]; o = [b['name'] for b in v if b['i'] not in I]; j = lambda q: '\n'.join('- ' + x for x in sorted(set(q)))
open('docs/BUILDINGS.md', 'w', encoding='utf8').write(f"# Building exteriors: what was checked\n\nFootprints and heights come from OpenStreetMap, Seattle GIS and USGS lidar for every building. Facade type and wall colour were checked separately:\n\n## Compared with a public photo ({len(set(a))})\n{j(a)}\n\n## Set from general knowledge, no usable photo found ({len(set(c))})\n{j(c)}\n\n## Automatic style only, not checked ({len(set(o))})\n{j(o)}\n")
