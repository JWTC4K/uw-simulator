"""Real recordings for the effects that used to be made from oscillators: the Red Square fall, Siddarth, UW Royale, the interface, chatter, the ambient beds and the fight sounds.
Searches Freesound for CC0 recordings (preview quality), trims and levels them, writes them to public/assets/snd, and adds them to the sound list and the credits.
usage: python -I tools/make_fx_sounds.py <cache dir> [--look] [name ...]   (needs numpy, imageio_ffmpeg; --look only prints what it would use)"""
import sys, site; sys.path.append(site.getusersitepackages())
import json, re, time, html, subprocess, pathlib, urllib.request, urllib.parse, numpy as np, imageio_ffmpeg
FF = imageio_ffmpeg.get_ffmpeg_exe(); SR = 44100; UA = {'User-Agent': 'Mozilla/5.0 (uw-sim-sound-fetch)'}
args = [a for a in sys.argv[1:] if not a.startswith('--')]; cache = pathlib.Path(args[0]); cache.mkdir(parents=True, exist_ok=True); only = set(args[1:]); look = '--look' in sys.argv
out = pathlib.Path('public/assets/snd'); out.mkdir(parents=True, exist_ok=True)
# name: (search, how many, source seconds from-to, longest kept in seconds, volume, loop length in seconds or 0, [words that must be in the title])
S = {
 'slip_squeak': ('shoe squeak', 4, .1, 1.5, .7, .6, 0, []), 'whistle_up': ('swanee whistle up', 1, .4, 4, 2.6, .55, 0, []), 'whistle_down': ('cartoon fall', 1, .4, 4, 2.4, .55, 0, []),
 'boing': ('cartoon boing', 3, .3, 2.5, 1.6, .6, 0, []), 'body_fall': ('body fall', 3, .2, 3, 1.6, .8, 0, []), 'sad_violin': ('sad trombone', 1, 1, 10, 6, .5, 0, []),
 'hero_fall': ('falling whistle', 1, 1, 6, 3.2, .5, 0, []), 'hero_launch': ('rocket launch', 2, 1, 8, 4.5, .7, 0, []), 'hero_whoosh': ('whoosh', 4, .3, 3, 1.6, .6, 0, []),
 'hero_laser': ('laser beam', 2, .8, 6, 2.8, .4, 0, []), 'hero_creak': ('metal creak', 3, .6, 6, 3, .6, 0, []),
 'roy_note': ('marimba note', 1, .3, 3, 1.6, .7, 0, []), 'roy_honk': ('goose honk', 3, .2, 2.5, 1.6, .6, 0, []), 'roy_firework': ('fireworks', 3, 1.5, 9, 5.5, .6, 0, []),
 'roy_fanfare': ('victory fanfare', 2, 2, 12, 6.5, .5, 0, []), 'roy_chute': ('parachute', 1, .5, 8, 3.2, .6, 0, []), 'roy_wind': ('wind gust', 2, 1.5, 10, 4, .5, 0, []),
 'roy_buzz': ('wrong answer buzzer', 2, .3, 3, 1.3, .5, 0, []), 'roy_ping': ('notification ping', 2, .3, 4, 1.6, .5, 0, []), 'roy_pop': ('pop', 3, .05, 1.2, .5, .6, 0, []),
 'ui_close': ('menu close', 2, .05, 1.2, .6, .5, 0, []), 'ui_mission': ('quest complete', 1, 1, 8, 3.8, .5, 0, []), 'ui_bad': ('error buzz', 2, .1, 2, .9, .4, 0, []),
 'ui_elevator': ('elevator ding', 2, .3, 5, 2.2, .5, 0, []), 'ui_bell': ('church bell', 1, 3, 20, 9, .5, 0, []), 'ui_type': ('keyboard key press', 5, .03, .8, .3, .5, 0, []), 'ui_ball': ('basketball bounce', 3, .1, 2, .8, .6, 0, []),
 'voice_m': ('male voice hmm', 5, .15, 1.6, .8, .6, 0, []), 'voice_f': ('female voice hmm', 5, .15, 1.6, .8, .6, 0, []), 'cloth': ('jacket rustle', 4, .1, 1.5, .6, .6, 0, []),
 'roll_bike': ('bicycle freewheel', 1, 5, 60, 3.2, .4, 3, []), 'roll_scooter': ('skateboard rolling', 1, 5, 90, 3.2, .4, 3, []), 'skid': ('tire screech', 1, 2, 20, 1.6, .5, 1.6, []),
 'city': ('city traffic ambience', 1, 15, 150, 20, .6, 20, []), 'fountain': ('fountain water', 1, 10, 150, 16, .6, 16, []),
 'heartbeat': ('heartbeat', 2, .3, 4, 1.3, .7, 0, []), 'cloth_rip': ('cloth tear', 3, .2, 2.5, 1.3, .6, 0, []), 'crack': ('wood snap', 3, .1, 2.5, 1.3, .7, 0, []),
 'drone': ('deep rumble', 2, 4, 40, 10, .5, 0, []), 'impact_heavy': ('heavy impact', 3, .3, 4, 2.2, .8, 0, []), 'punch': ('punch', 3, .1, 1.5, .7, .6, 0, []),
 'erupt': ('volcano eruption', 1, 3, 60, 12, .8, 0, []), 'quake': ('volcano eruption', 1, 12, 120, 12, .6, 12, []), 'rock_break': ('rock falling', 3, .4, 7, 3, .8, 0, ['rock']), 'meteor': ('jet flyby', 2, 2, 14, 4, .5, 0, []),
 'pour': ('filling glass water', 2, 1, 12, 1.8, .6, 0, []), 'gulp': ('gulp', 3, .1, 1.5, .7, .7, 0, []), 'spill': ('water spill', 2, .3, 5, 1.6, .7, 0, []), 'geyser': ('water hose spray', 1, 2, 60, 5, .6, 0, []), 'plunge': ('big water splash', 2, .5, 6, 3, .8, 0, []),
 'clipper': ('hair clipper', 1, 4, 90, 4, .45, 4, []), 'snip': ('scissors cutting', 3, .1, 4, .7, .6, 0, []), 'spray': ('aerosol spray', 2, .4, 6, 1.4, .45, 0, []),
 'ref_whistle': ('referee whistle', 2, .4, 4, 1.4, .5, 0, []), 'kick': ('ball kick', 2, .1, 2, .8, .7, 0, []), 'catch': ('ball catch', 2, .1, 2, .6, .6, 0, []), 'drumline': ('drumline', 1, 4, 60, 8, .5, 0, []), 'stadium': ('stadium crowd', 1, 15, 240, 20, .55, 20, []),
 'crowd_ooh': ('crowd gasp', 2, .8, 6, 3.2, .6, 0, []), 'crowd_cheer': ('crowd cheer', 2, 2, 10, 5.5, .6, 0, []),
 # the Costco Club mission: the flying warehouse, its jets and what falls off it
 'jet_roar': ('jet engine', 1, 10, 180, 8, .7, 8, ['jet']), 'jet_start': ('jet engine start', 1, 4, 60, 9, .8, 0, ['jet']), 'air_horn': ('air horn', 1, .4, 5, 2.5, .55, 0, ['horn']),
 'scan_beep': ('barcode scanner beep', 2, .05, 2, .5, .45, 0, []), 'splat': ('squelch', 1, .1, 2, .8, .6, 0, [])
}
# Beats cut to exactly four bars, so they loop in time with the mog battle (130 beats a minute) and the dance (120).
BEAT = {'beat_mog': ('741959', 'numerocuatro', 'TRAP BEAT 130 bpm Distorted', '741/741959_1694253', 7.384615, .5), 'beat_dance': ('564372', 'josefpres', 'House loops 010 short version with drums 120 bmp', '564/564372_5674468', 8, .5)}
BAD = ('moan', 'melee', 'laugh')
def get(u):
    for k in range(5):
        try: return urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=60).read()
        except Exception as e: print('  wait', str(e)[:60], flush=True); time.sleep(6 * (k + 1))
def find(q, lo, hi):
    f = urllib.parse.quote(f'license:"Creative Commons 0" duration:[{lo} TO {hi}]'); u = f'https://freesound.org/search/?q={urllib.parse.quote(q)}&f={f}&s=downloads+desc'
    p = cache / ('q_' + re.sub(r'\W+', '_', q) + f'_{lo}_{hi}.html')
    if not p.exists(): b = get(u); p.write_bytes(b or b''); time.sleep(1.2)
    h = p.read_text('utf8', 'ignore'); r = []
    for m in re.finditer(r'data-sound-id="(\d+)"\s+data-username="([^"]+)".*?data-mp3="([^"]+)".*?data-title="([^"]*)"\s+data-duration="([\d.]+)".*?data-num-downloads="(\d+)"', h, re.S):
        i, user, mp3, title, dur, dl = m.groups(); r.append(dict(id=i, user=user, mp3=mp3, title=html.unescape(title), dur=float(dur), dl=int(dl)))
    return r
def decode(b):
    p = subprocess.run([FF, '-v', 'error', '-i', 'pipe:0', '-f', 'f32le', '-ac', '1', '-ar', str(SR), 'pipe:1'], input=b, capture_output=True); return np.frombuffer(p.stdout, np.float32).copy()
def encode(x, path):
    subprocess.run([FF, '-v', 'error', '-y', '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-i', 'pipe:0', '-codec:a', 'libmp3lame', '-b:a', '80k', str(path)], input=x.astype(np.float32).tobytes(), check=True)
def trim(x, keep):
    if not len(x): return x
    pk = np.abs(x).max()
    if pk < 1e-4: return x[:0]
    a = np.nonzero(np.abs(x) > pk * .01)[0]; x = x[max(0, a[0] - int(.005 * SR)):a[-1] + int(.04 * SR)]
    if len(x) > keep * SR: x = x[:int(keep * SR)]; n = int(.12 * SR); x[-n:] *= np.linspace(1, 0, n)
    n = min(int(.004 * SR), len(x)); x[:n] *= np.linspace(0, 1, n); return x * (.89 / max(1e-4, np.abs(x).max()))
def loopify(x, L):
    n = int(L * SR); xf = int(.8 * SR); s = int(min(2, max(0, len(x) / SR - L - 1.2)) * SR); x = x[s:]
    if len(x) < n + xf: n = len(x) - xf
    y = x[:n].copy(); t = np.linspace(0, np.pi / 2, xf); y[:xf] = y[:xf] * np.sin(t) + x[n:n + xf] * np.cos(t); return y * (.89 / max(1e-4, np.abs(y).max()))
mf = out / 'sounds.json'; man = json.loads(mf.read_text('utf8')); cf = pathlib.Path('public/assets/credits.json'); cr = json.loads(cf.read_text('utf8')); have = {c['source'] for c in cr['sounds']}
for name, (q, n, lo, hi, keep, vol, loop, need) in S.items():
    if only and name not in only: continue
    c = [r for r in find(q, lo, hi) if all(w in r['title'].lower() for w in need) and not any(w in r['title'].lower() for w in BAD)][:n]
    print(f'{name:14} <- {q!r}:', ' | '.join(f"{r['title'][:34]} ({r['dur']:.1f}s, {r['dl']}dl, #{r['id']})" for r in c) or 'NOTHING', flush=True)
    if look or not c: continue
    files = []
    for k, r in enumerate(c):
        raw = cache / f"{r['id']}.mp3"
        if not raw.exists(): b = get(r['mp3'].replace('-lq.', '-hq.')) or get(r['mp3']); raw.write_bytes(b or b''); time.sleep(.6)
        x = decode(raw.read_bytes()); x = loopify(x, loop) if loop else trim(x, keep)
        if len(x) < SR * .03: print('   too short', r['id']); continue
        f = f'{name}{k}.mp3'; encode(x, out / f); files.append(f)
        src = f"https://freesound.org/people/{r['user']}/sounds/{r['id']}/"
        if src not in have: cr['sounds'].append(dict(id=r['title'], authors=[r['user']], license='CC0 1.0', source=src)); have.add(src)
    if files: e = dict(f=files, v=vol); loop and e.update(loop='sfx' if name.startswith('roll') or name == 'skid' else 'amb', len=loop); man['s'][name] = e
for name, (i, user, title, path, L, vol) in BEAT.items():
    if look or only and name not in only: continue
    x = decode(get(f'https://cdn.freesound.org/previews/{path}-hq.mp3')); n = int(round(L * SR)); x = np.pad(x, (0, max(0, n - len(x))))[:n]; encode(x * (.89 / np.abs(x).max()), out / f'{name}0.mp3'); man['s'][name] = dict(f=[f'{name}0.mp3'], v=vol)
    src = f'https://freesound.org/people/{user}/sounds/{i}/'
    if src not in have: cr['sounds'].append(dict(id=title, authors=[user], license='CC0 1.0', source=src)); have.add(src)
if not look:
    mf.write_text(json.dumps(man, indent=1), 'utf8'); cf.write_text(json.dumps(cr), 'utf8')
