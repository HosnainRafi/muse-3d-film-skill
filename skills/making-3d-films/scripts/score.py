"""score.py: an original score and sound effects, computed from film.json. Each shot has a "mood"; the harmony changes with it."""
import numpy as np, soundfile as sf
from scipy.signal import butter, fftconvolve, resample_poly, sosfilt
SR = 44100; BASE = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)
# chords are scale steps of a major key (6 = the relative minor); layers are loudness 0..1
MOODS = {
    'alone':  dict(chords=[6, 4, 1, 5], pad=.8, piano=0, strings=0, bass=.3, arp=0, tune=.8),
    'tender': dict(chords=[1, 6, 4, 1], pad=.6, piano=.7, strings=.25, bass=.35, arp=0, tune=.5),
    'hope':   dict(chords=[6, 4, 1, 5], pad=.5, piano=.2, strings=.45, bass=.55, arp=.75, tune=0),
    'wonder': dict(chords=[1, 3, 4, 1], pad=.6, piano=0, strings=.7, bass=.7, arp=.8, tune=0),
    'power':  dict(chords=[2, 4, 5, 5], pad=.4, piano=0, strings=1, bass=1, arp=.8, tune=0),
    'tense':  dict(chords=[6, 6, 4, 3], pad=.8, piano=0, strings=.5, bass=.9, arp=.3, tune=0),
    'sad':    dict(chords=[6, 3, 4, 1], pad=.7, piano=.6, strings=.3, bass=.35, arp=0, tune=.4),
    'still':  dict(chords=[6], pad=.45, piano=.25, strings=0, bass=0, arp=0, tune=0),
    'heart':  dict(chords=[4, 1, 2, 5, 6, 4], pad=.6, piano=.6, strings=1, bass=.8, arp=0, tune=1),
    'end':    dict(chords=[4, 5, 1], pad=.6, piano=.6, strings=.75, bass=.6, arp=0, tune=.8),
    'none':   dict(chords=[1], pad=0, piano=0, strings=0, bass=0, arp=0, tune=0),
}
SOUNDS = 'rumble whoosh wind waves sparkle bell heartbeat click rain drone engine roar snap'.split()
SCALE = [0, 2, 4, 5, 7, 9, 11]

def make(d, F, T):
    M = {'key': 'D', 'tempo': 70, 'seed': 1, 'level': 1, **F['music']}; END = T['total']; N = int((END + 1) * SR); R = np.random.default_rng(M['seed']); S = {s['id']: s for s in T['shots']}
    root = 48 + (BASE[M['key'][0].upper()] + M['key'].count('#') - M['key'][1:].count('b')) % 12; root -= 12 if root > 55 else 0; hz = lambda m: 440 * 2 ** ((m - 69) / 12); deg = lambda k: root + SCALE[(k - 1) % 7] + 12 * ((k - 1) // 7)
    bus = {k: np.zeros((N, 2), np.float32) for k in ('piano', 'strings', 'pad', 'bass', 'fx')}; filt = lambda x, f, kind='low', o=2: sosfilt(butter(o, f, kind, fs=SR, output='sos'), x, axis=0)
    def put(b, t, x, pan=0.0, g=1.0):
        i = int(t * SR)
        if i < 0: x = x[-i:]; i = 0
        x = x[:max(0, N - i)]
        if not len(x): return
        if x.ndim == 1: p = (pan + 1) * np.pi / 4; x = np.stack([x * np.cos(p), x * np.sin(p)], 1)
        bus[b][i:i + len(x)] += (x * g).astype(np.float32)
    clock = lambda s: np.arange(int(s * SR)) / SR; table = np.arange(4097) / 4096 * 2 * np.pi; saw = {n: sum(np.sin(k * table) / k ** 1.25 for k in range(1, n + 1)) for n in (3, 5, 9)}; look = lambda tb, ph: np.interp((ph % 1) * 4096, np.arange(4097), tb); memo = {}
    def piano(m, t, v, s=5.0):
        k = (m, round(v, 1), s)
        if k not in memo:
            f, tt, x = hz(m), clock(s), 0
            for h in range(1, 11):
                fh = f * h * np.sqrt(1 + .00035 * h * h)
                if fh > 9000: break
                a = h ** -1.35 * np.exp(-(h - 1) * (1.05 - .75 * v)); dec = (.42 + f / 900) * (1 + .32 * (h - 1)); x = x + a * np.sin(2 * np.pi * fh * tt) * (1 + .3 * np.sin(2 * np.pi * .4 * tt + h)) * (.7 * np.exp(-dec * tt) + .3 * np.exp(-dec * .28 * tt))
            n = 2200; x[:n] += filt(R.normal(size=n), 900) * np.exp(-np.arange(n) / 380) * .1; memo[k] = x * np.minimum(1, tt / .004) * np.minimum(1, (s - tt) / .4)
        put('piano', t + R.normal() * .009, memo[k], np.clip((m - 60) / 40, -.6, .6), v * .32)
    def strings(ms, t, s, v):
        rel = 2.2; tt = clock(s + rel); env = np.minimum(1, tt / 1.5) ** 1.4 * np.clip((s + rel - tt) / rel, 0, 1) ** 1.3; out = np.zeros((len(tt), 2)); vib = np.minimum(1, tt / 1.5)
        for m in ms:
            f = hz(m); tb = saw[9 if f < 300 else 5 if f < 600 else 3]
            for _ in range(5): ph = (tt + .0032 * vib * -np.cos(2 * np.pi * (w := 4.7 + R.random() * .8) * tt + R.random() * 6) / (2 * np.pi * w)) * f * (1 + R.normal() * .0022) + R.random(); x = look(tb, ph); p = R.uniform(-.8, .8); out += np.stack([x * (1 - p) / 2, x * (1 + p) / 2], 1)
        put('strings', t, filt(out, 1000 + 1100 * v) * env[:, None], g=v * .066)
    def pad(ms, t, s, v):
        rel = 3; tt = clock(s + rel); env = np.minimum(1, tt / 2.2) ** 1.5 * np.clip((s + rel - tt) / rel, 0, 1) ** 1.5
        for m in ms: put('pad', t, sum(np.sin(2 * np.pi * hz(m) * k * (1 + R.normal() * .001) * tt + R.random() * 6) * a for k, a in ((1, 1), (2, .35), (3, .12), (1.004, .6))) * (1 + .18 * np.sin(2 * np.pi * (.11 + .08 * R.random()) * tt)) * env, R.uniform(-.6, .6), v * .07)
    def bass(m, t, s, v): tt = clock(s + 1); f = hz(m); put('bass', t, (np.sin(2 * np.pi * f * tt) + .35 * np.sin(4 * np.pi * f * tt) + .1 * np.sin(6 * np.pi * f * tt)) * np.minimum(1, tt / .25) * np.clip(s + 1 - tt, 0, 1), 0, v * .15)
    # one short theme for the whole film, so it can come back: five steps of the pentatonic scale, rising then resting
    beat = 60 / M['tempo']; steps = [1, 2, 3, 5, 6, 8, 9, 10]; i = int(R.integers(1, 3)); theme = [(steps[i], 1), (steps[i + 1 + int(R.integers(0, 2))], 1), (steps[i + 3], 2), (steps[i + 2], 1), (steps[i + int(R.integers(0, 2))], 3)]
    prev = None
    for q, s in zip(F['shots'], T['shots']):
        mood = q.get('mood') or prev or 'tender'
        if mood not in MOODS: raise SystemExit(f"STOP: shot {q['id']}: unknown mood \"{mood}\". There are: {' '.join(MOODS)}")
        m = MOODS[mood]; prev = mood; a, b = s['start'], s['end']; n = max(1, round((b - a) / (beat * 4))); ch = m['chords']
        if mood == 'end' and n < 3: ch = ch[-n:]
        elif mood == 'end': ch = [ch[min(2, j * 3 // n)] for j in range(n)]
        for j in range(n):
            k = ch[j % len(ch)]; t = a + (b - a) * j / n; L = (b - a) / n; tri = [deg(k), deg(k + 2), deg(k + 4), deg(k + (8 if k in (1, 4) else 6))]; low = [x - 12 if x > root + 12 else x for x in tri]
            if m['pad']: pad([low[0] , low[2], tri[3]], t - .6, L + .4, m['pad'])
            if m['strings']: strings([tri[1], tri[2], tri[3]] + ([tri[0] + 12] if m['strings'] > .8 else []), t - .5, L + .2, m['strings'])
            if m['bass']: bass(low[0] - (12 if low[0] > 43 else 0), t, L, m['bass'])
            if m['piano']: [piano(x, t + i * .055, .42 * m['piano'], 6.0) for i, x in enumerate(low[:1] + tri[1:])]
            if m['arp']: c = max(2, round(L / (beat / 2))); [piano(tri[[0, 1, 2, 3, 2, 1, 2, 3][i % 8]] + 12, t + L * i / c, .5 * m['arp'] * (1 if i % 4 == 0 else .72), 2.6) for i in range(c)]
        if m['tune']:
            t = a + (.9 if a < .1 else .25); u = min(beat, max(.35, (b - a - .4) / 8))
            for k, l in theme: piano(deg(k) + 12, t, .55 * m['tune'], 6.0); t += l * u
    # ---- sounds: {"kind": "rumble", "at": 1.0, "for": 6, "level": 1}
    noise = lambda s: R.normal(size=int(s * SR)); hump = lambda n, p=.4: np.where((u := np.linspace(0, 1, n)) < p, (u / p) ** 2, ((1 - u) / (1 - p)) ** 1.5)
    def ends(x, a=.8, b=1.2): tt = np.arange(len(x)) / SR; return x * np.clip(tt / a, 0, 1) * np.clip((len(x) / SR - tt) / b, 0, 1)
    def sound(kind, t, s, v):
        if kind == 'rumble':
            x = noise(s); y = ends((filt(x, 75) * 5 + filt(x, 240) * 1.5 + filt(filt(x, 1500), 350, 'high') * .2) * (1 + .4 * filt(noise(s), 7) * 40), .7, min(3, s / 2)); put('fx', t, y, -.15, .3 * v); put('fx', t + .016, y, .25, .26 * v)
        elif kind == 'whoosh': x = noise(s); u = np.linspace(0, 1, len(x)); y = (filt(x, 200) * 3 * (1 - u) + filt(x, 900) * u) * hump(len(x), .5); put('fx', t, np.stack([y * (1 - u), y * u], 1), g=.4 * v)
        elif kind == 'wind': [put('fx', t, ends(filt(filt(noise(s), f), f / 3, 'high') * (.6 + .4 * np.sin(2 * np.pi * w * clock(s) + p)), 1.5, 1.5)[:int(s * SR)], pan, .22 * v) for f, w, p, pan in ((420, .13, 0, -.5), (700, .19, 2, .5))]
        elif kind == 'waves':
            for c in np.arange(0, s, 4.6): L = min(6.5, s - c + 1); x = noise(L); put('fx', t + c, filt(filt(x, 1500), 150, 'high') * hump(len(x), .35), R.uniform(-.5, .5), .11 * v)
        elif kind == 'rain': [put('fx', t, ends(filt(noise(s), 1800, 'high')), p, .035 * v) for p in (-.8, .8)]; [put('fx', t + R.random() * s, filt(noise(.03), 3500) * np.exp(-clock(.03) * 160), R.uniform(-1, 1), .12 * v) for _ in range(int(s * 14))]
        elif kind == 'sparkle':
            for i in range(int(s * 2)): f = hz(deg([1, 3, 5, 6, 8, 10][R.integers(6)]) + 36); tt = clock(1.8); put('fx', t + R.random() * s, (np.sin(2 * np.pi * f * tt) + .4 * np.sin(2 * np.pi * f * 2.76 * tt) * np.exp(-tt * 4)) * np.exp(-tt * 4), R.uniform(-.8, .8), .022 * v)
        elif kind == 'bell': tt = clock(5); f = hz(deg(1) + 12); put('fx', t, sum(a * np.sin(2 * np.pi * f * h * tt) * np.exp(-tt * k) for h, a, k in ((1, 1, .7), (2.0, .6, 1.0), (2.4, .4, 1.5), (3.0, .3, 2), (4.5, .2, 3))) * np.minimum(1, tt / .003), 0, .10 * v)
        elif kind == 'heartbeat':
            for c in np.arange(0, s - .4, 1.05): [put('fx', t + c + o, np.sin(2 * np.pi * (52 + 30 * np.exp(-clock(.25) * 40)) * clock(.25)) * np.exp(-clock(.25) * 16), 0, g * v) for o, g in ((0, .5), (.28, .33))]
        elif kind == 'click': put('fx', t, filt(noise(.05), 3500) * np.exp(-clock(.05) * 150), 0, .3 * v)
        elif kind == 'engine':   # a small propeller plane
            tt = clock(s); f = 74 * (1 + .03 * np.sin(2 * np.pi * .31 * tt) + .012 * np.sin(2 * np.pi * 5.3 * tt)); ph = np.cumsum(f) / SR; y = look(saw[9], ph) * (1 + .55 * np.sin(np.pi * ph)) + .5 * look(saw[9], ph * 1.507) + .5 * noise(s) * (np.sin(2 * np.pi * ph) > .2); put('fx', t, ends(filt(y, 850), .25, .35), 0, .075 * v)
        elif kind == 'roar':     # a very large animal
            tt = clock(s); u = tt / s; f = 46 + 44 * np.sin(np.pi * np.minimum(1, u * 1.15)) ** 1.5 + 5 * filt(noise(s), 14) * 12; ph = np.cumsum(f) / SR; y = np.tanh(2.6 * (look(saw[9], ph) * (1 + .8 * look(saw[3], ph * .5)) + .9 * filt(noise(s), 900))); y = sum(g * filt(filt(y, h), l, 'high') for l, h, g in ((40, 190, 1.5), (260, 620, 1.1), (900, 1500, .5), (2300, 3400, .16))); y = np.tanh(1.3 * y * hump(len(tt), .28) ** .8); put('fx', t, y, -.1, .33 * v); put('fx', t + .013, y, .2, .3 * v)
        elif kind == 'snap': tt = clock(.7); put('fx', t, np.sin(2 * np.pi * (44 * tt + 3.4 * (1 - np.exp(-tt * 26)))) * np.exp(-tt * 7) * 1.4 + filt(filt(noise(.7), 3800), 500, 'high') * np.exp(-tt * 60) * 1.6, 0, .5 * v)
        elif kind == 'drone': tt = clock(s); put('fx', t, ends(sum(np.sin(2 * np.pi * hz(deg(1) - 24) * h * tt + h) / h for h in (1, 2, 3)) * (1 + .3 * np.sin(2 * np.pi * .2 * tt)), 1.5, 1.5), 0, .16 * v)
    for q in F['shots']:
        for x in q.get('sounds', []):
            if x.get('kind') not in SOUNDS: raise SystemExit(f"STOP: shot {q['id']}: unknown sound {x.get('kind')}. There are: {' '.join(SOUNDS)}")
            s = S[q['id']]; at = x.get('at', 0); sound(x['kind'], s['start'] + at, max(.5, x.get('for', s['seconds'] - at)), x.get('level', 1))
    # ---- one room for everything; the music steps back while somebody speaks
    n = int(3.6 * SR); ir = R.normal(size=(n, 2)) * np.exp(-np.arange(n) / SR * 1.8)[:, None]; ir = filt(filt(ir, 4200), 180, 'high'); ir[:int(.018 * SR)] = 0; ir /= np.sqrt((ir ** 2).sum(0)); room = lambda x: np.stack([fftconvolve(x[:, c], ir[:, c])[:N] for c in (0, 1)], 1)
    music = bus['piano'] + bus['strings'] + bus['pad'] + bus['bass'] + .85 * room(bus['piano'] * .42 + bus['strings'] * .45 + bus['pad'] * .35); fx = bus['fx'] + .3 * room(bus['fx']); top = np.percentile(np.abs(music[::7]), 99.7); music *= .33 * M['level'] / top if top > 0 else 0
    v, sr = sf.read(f'{d}/audio/voice.wav'); v = resample_poly(v, 147, 80); v = np.pad(v, (0, max(0, N - len(v))))[:N]; loud = abs(v) > .02; has = loud.any(); act = np.zeros(N)
    if has: v = filt(v, 75, 'high'); v = np.tanh(v / np.sqrt((v[loud] ** 2).mean()) * .115 * 1.3) / 1.3
    for l in T['lines']: act[max(0, int((l['start'] - .25) * SR)):int((l['end'] + .35) * SR)] = 1
    k = np.hanning(int(.45 * SR)); act = fftconvolve(act, k / k.sum(), 'same')[:, None]; v = np.stack([v, v], 1); tt = np.arange(N)[:, None] / SR; fade = np.clip((END - tt) / 2.4, 0, 1) ** 1.2 * np.clip(tt, 0, 1); music = music * (1 - .58 * act); fx = fx * .8 * (1 - .42 * act)
    mix = (music + fx) * fade + v + (.045 * room(v) if has else 0); mix = np.tanh(mix * 1.05) / 1.05; mix *= min(1, .94 / max(1e-6, np.abs(mix).max())); sf.write(f'{d}/audio/mix.wav', mix[:int(END * SR)], SR, subtype='PCM_16'); db = lambda x: 20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-6)
    for q, s in zip(F['shots'], T['shots']): i, j = int(s['start'] * SR), int(s['end'] * SR); print(f"{s['id']:12} {q.get('mood', '-'):8} music {db(music[i:j]):6.1f}  sounds {db(fx[i:j]):6.1f}  voice {db(v[i:j]):6.1f} dB")
    print('made', f'{d}/audio/mix.wav')
