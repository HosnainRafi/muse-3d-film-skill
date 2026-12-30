"""film: make a narrated 3D film from a folder with film.json and scenes.js.

  film new DIR                      start a project (a working two-shot film to change)
  film voice DIR [--draft]          narration + timeline.json (--draft: guess the lengths, no voice)
  film stills DIR SHOT:T,T ...      quick pictures -> stills/sheet.jpg (no SHOT = every shot at 15/50/85 %)
  film animatic DIR                 whole film, small and rough -> preview.mp4 + animatic/sheet*.jpg + jump report
  film score DIR                    music and sounds under the voice -> audio/mix.wav
  film render DIR [SHOT ...]        all final pictures; run again to continue. --size --samples --jobs
  film build DIR                    captions, titles, fades, sound -> film.mp4 and film-small.mp4
  film check DIR                    look for missing, frozen, black or jumping pictures, bad loudness -> check/sheet*.jpg
"""
import argparse, glob, json, math, os, re, shutil, subprocess, sys, tempfile, time
from concurrent.futures import ThreadPoolExecutor
HERE = os.path.dirname(os.path.abspath(__file__)); HOME = os.environ['FILM_HOME']

def die(m): sys.exit('STOP: ' + m)
def load(d):
    p = os.path.join(d, 'film.json')
    if not os.path.exists(p): die(f'{p} not found')
    try: F = json.load(open(p, encoding='utf-8'))
    except json.JSONDecodeError as e: die(f'film.json is not valid JSON: {e}')
    F = {'title': '', 'fps': 24, 'size': [1920, 1080], 'voice': 'af_heart', 'speed': 0.88, 'lang': 'en-us', 'say': {}, 'font': 'Inter', 'captions': True, 'samples': 5, 'music': {}, **F}
    ids = [s.get('id') for s in F.get('shots', [])]
    if not ids or None in ids or len(set(ids)) != len(ids): die('film.json needs "shots", each with its own "id"')
    if any(not re.fullmatch(r'[A-Za-z_]\w*', i) for i in ids): die('shot ids must be plain words (letters, digits, _): scenes.js exports a function with the same name')
    return F
def timeline(d):
    p = os.path.join(d, 'timeline.json')
    if not os.path.exists(p): die('no timeline.json yet: run "film voice" first')
    T = json.load(open(p, encoding='utf-8')); F = load(d)
    if [s['id'] for s in T['shots']] != [s['id'] for s in F['shots']]: die('the shots in film.json changed after "film voice": run it again')
    return F, T
def run(*c, **k): return subprocess.run([str(x) for x in c], check=True, **k)
def count(s, fps): return round(s['seconds'] * fps)

# ---------------------------------------------------------------- voice
def voice(a):
    F = load(a.dir); fps, SR = F['fps'], 24000; import numpy as np, soundfile as sf
    mute = F['voice'] == 'none'
    if not a.draft and not mute:
        from kokoro_onnx import Kokoro
        K = Kokoro(f'{HOME}/voice/kokoro-v1.0.onnx', f'{HOME}/voice/voices-v1.0.bin')
        if F['voice'] not in K.get_voices(): die(f"unknown voice {F['voice']}. There are: {' '.join(K.get_voices())}")
    t, shots, lines, track = 0.0, [], [], []
    for s in F['shots']:
        t0 = t; t += s.get('lead', 0.6)
        for i, text in enumerate(s.get('lines', [])):
            if i: t += s.get('gap', 0.6)
            if a.draft or mute: n = max(len(text.split()) / 2.35, len(text) / 15) + 0.35 * len(re.findall(r'[,.:;!?\u0964]', text))
            else:
                say = text
                for x, y in F['say'].items(): say = say.replace(x, y)
                w, sr = K.create(say, voice=F['voice'], speed=F['speed'], lang=F['lang']); q = np.where(abs(w) > 0.004)[0]
                if not len(q): die(f'the voice made no sound for: {text}')
                w = w[max(0, q[0] - 600):q[-1] + 2400]; track.append((t, w)); n = len(w) / SR
            lines.append(dict(shot=s['id'], start=round(t, 3), end=round(t + n, 3), text=text)); t += n
        t = max(t + s.get('tail', 0.8), t0 + s.get('atleast', 0)); t = math.ceil(t * fps - 1e-6) / fps
        shots.append(dict(id=s['id'], start=round(t0, 5), end=round(t, 5), seconds=round(t - t0, 5)))
    os.makedirs(f'{a.dir}/audio', exist_ok=True); out = np.zeros(int((t + 0.2) * SR), np.float32)
    for x, w in track: i = int(x * SR); out[i:i + len(w)] += w[:len(out) - i]
    sf.write(f'{a.dir}/audio/voice.wav', out, SR); json.dump(dict(total=round(t, 5), fps=fps, draft=bool(a.draft), shots=shots, lines=lines), open(f'{a.dir}/timeline.json', 'w'), indent=1, ensure_ascii=False)
    for s in shots: print(f"{s['id']:12} starts {s['start']:7.2f}  lasts {s['seconds']:6.2f} s")
    print(f"TOTAL {t:.1f} s ({int(t // 60)}:{t % 60:04.1f}), {count(dict(seconds=t), fps)} pictures at {fps} a second{'  (draft: lengths are guesses)' if a.draft else ''}")

# ---------------------------------------------------------------- pictures
def draw(d, T, jobs, out, size, fps, samples, workers, quiet=False):
    """jobs: {shot: [frame, ...]}. Splits the work, skips nothing itself, returns seconds per picture for each shot."""
    S = {s['id']: s for s in T['shots']}; todo = []; total = sum(map(len, jobs.values())); done = [0]; spent = {}; bad = []; t0 = time.time(); last = [0]
    for k, L in jobs.items():
        n = max(1, min(workers * 3, math.ceil(len(L) / 60))); todo += [(k, L[len(L) * j // n:len(L) * (j + 1) // n]) for j in range(n) if L]
    def one(job):
        k, L = job; s = S[k]; ln = [dict(start=round(l['start'] - s['start'], 3), end=round(l['end'] - s['start'], 3), text=l['text']) for l in T['lines'] if l['shot'] == k]
        if any(b[0] == k for b in bad): return
        p = subprocess.Popen(['node', f'{HERE}/render.mjs', f'--project={d}', f'--shot={k}', f'--out={out}/{k}', f'--size={size[0]}x{size[1]}', f'--fps={fps}', f'--seconds={s["seconds"]}', f'--samples={samples}', '--frames=' + ','.join(map(str, L)), '--lines=' + json.dumps(ln)], stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
        for row in p.stdout:
            if row.startswith('FRAME'):
                done[0] += 1; spent.setdefault(k, []).append(float(row.split()[3])); now = time.time()
                if not quiet and done[0] >= workers * 4 and now - last[0] > 30: last[0] = now; e = (now - t0) / done[0] * (total - done[0]); print(f'{done[0]}/{total} pictures, about {e / 60:.0f} min left', flush=True)
        e = p.stderr.read(); 
        if p.wait(): bad.append((k, e.strip()[-1500:]))
    with ThreadPoolExecutor(workers) as ex: list(ex.map(one, todo))
    if bad: die('\n'.join(dict((e, 1) for _, e in bad)))
    return {k: sorted(v)[(len(v) - 1) // 2] for k, v in spent.items()}
def sheet(files, names, out, cols=4, w=480, most=48):
    from PIL import Image, ImageDraw
    made = []
    for p in range(0, len(files), most):
        G = files[p:p + most]; h = round(w * (lambda s: s[1] / s[0])(Image.open(G[0]).size)); S = Image.new('RGB', (cols * w, -(-len(G) // cols) * h))
        for i, f in enumerate(G): im = Image.open(f).convert('RGB').resize((w, h)); ImageDraw.Draw(im).text((6, 4), names[p + i], fill=(120, 255, 120)); S.paste(im, (i % cols * w, i // cols * h))
        q = out.replace('.jpg', f'{p // most}.jpg') if len(files) > most else out; S.save(q, quality=88); made.append(q)
    return made
def parse(x): 
    m = re.fullmatch(r'(\d+)x(\d+)', x)
    if not m: die('--size looks like 960x540')
    return [int(m[1]) // 2 * 2, int(m[2]) // 2 * 2]
def small(F, w): k = w / max(F['size']); return [round(F['size'][0] * k / 2) * 2, round(F['size'][1] * k / 2) * 2]
def stills(a):
    F, T = timeline(a.dir); fps = F['fps']; S = {s['id']: s for s in T['shots']}; jobs = {}
    for w in a.what or [s + ':' for s in S]:
        k, _, ts = w.partition(':')
        if k not in S: die(f'no shot "{k}". There are: {" ".join(S)}')
        L = [float(x) for x in ts.split(',') if x] or [S[k]['seconds'] * q for q in (.15, .5, .85)]; jobs[k] = [min(count(S[k], fps) - 1, round(x * fps)) for x in L]
    out = f'{a.dir}/stills'; shutil.rmtree(out, ignore_errors=True); size = parse(a.size) if a.size else small(F, 960); n = a.samples or 4
    sec = draw(a.dir, T, jobs, out, size, fps, n, a.jobs, True); f = [(f'{out}/{k}/{i:06}.jpg', f'{k} {i / fps:.2f}s') for k, L in jobs.items() for i in L]
    print('LOOK AT', *sheet([x[0] for x in f], [x[1] for x in f], f'{out}/sheet.jpg', 2 if len(f) < 9 else 4, 960 if len(f) < 9 else 480))
    k = (F['size'][0] * F['size'][1]) / (size[0] * size[1]) * F['samples'] / n
    print('seconds per picture here:', ', '.join(f'{x} {v:.1f}' for x, v in sec.items())); est = sum(sec[x] * k * count(S[x], fps) for x in sec) / a.jobs / 60
    print(f'final render of these shots at {F["size"][0]}x{F["size"][1]}, {F["samples"]} samples: very roughly {est:.0f} min (upper guess)')
def pictures(d, T, fps, sub):
    out = []
    for s in T['shots']:
        L = [f"{d}/{sub}/{s['id']}/{i:06}.jpg" for i in range(count(s, fps))]; miss = [f for f in L if not os.path.exists(f)]
        if miss: die(f"shot {s['id']}: {len(miss)} of {len(L)} pictures are missing. Run the render again.")
        out.append((s, L))
    return out
def jumps(P, fps):
    import numpy as np
    from PIL import Image
    def g(f): im = Image.open(f); im.draft('L', (320, 180)); return np.asarray(im.convert('L').resize((160, 90)), np.float32)
    ok = True
    for s, L in P:
        with ThreadPoolExecutor(4) as ex: X = list(ex.map(g, L))
        lv = float(np.mean([x.mean() for x in X])); note = []
        if len(X) > 3:
            D = np.array([abs(p - q).mean() for p, q in zip(X, X[1:])]); R = D / (np.array([np.median(D[max(0, i - 6):i + 7]) for i in range(len(D))]) + 0.35); i = int(R.argmax())
            if R[i] > (4 if fps > 12 else 8): note.append(f'JUMP x{R[i]:.0f} at {(i + 1) / fps:.2f}s')
            if np.median(D) < 0.03: note.append('almost nothing moves')
        if lv < 5: note.append('very dark')
        if lv > 235: note.append('very bright')
        ok &= not note; print(f"{s['id']:12} brightness {lv:5.0f}  {'; '.join(note) or 'ok'}")
    return ok
def animatic(a):
    F, T = timeline(a.dir); fps = 6; out = f'{a.dir}/animatic'; shutil.rmtree(out, ignore_errors=True); size = parse(a.size) if a.size else small(F, 480)
    draw(a.dir, T, {s['id']: list(range(count(s, fps))) for s in T['shots']}, out, size, fps, a.samples or 1, a.jobs); P = pictures(a.dir, T, fps, 'animatic'); jumps(P, fps)
    G = [(L[i], f"{s['id']} {i / fps:.1f}s") for s, L in P for i in range(0, len(L), 9)]; print('LOOK AT', *sheet([g[0] for g in G], [g[1] for g in G], f'{out}/sheet.jpg', 5, 384, 60))
    join(a.dir, F, T, P, fps, f'{a.dir}/preview.mp4', 24, small(F, 960)); print('made', f'{a.dir}/preview.mp4')
def stamp(d, F, T, size, n):
    import hashlib
    h = hashlib.sha256(json.dumps([size, n, F['fps'], T['shots']]).encode())
    for f in sorted(glob.glob(f'{d}/*.js') + glob.glob(f'{HERE}/../engine/*.js')): h.update(open(f, 'rb').read())
    return h.hexdigest()[:16]
def render(a):
    F, T = timeline(a.dir)
    if T.get('draft'): die('timeline.json comes from "voice --draft": run "film voice" without --draft first')
    size = parse(a.size) if a.size else F['size']; n = a.samples or F['samples']; out = f'{a.dir}/frames'; os.makedirs(out, exist_ok=True); m = f'{out}/made-with'; now = stamp(a.dir, F, T, size, n); old = open(m).read() if os.path.exists(m) else None
    if a.redo:
        for k in a.shots or [s['id'] for s in T['shots']]: shutil.rmtree(f'{out}/{k}', ignore_errors=True)
    elif old and old != now and any(glob.glob(f'{out}/*/*.jpg')): die('the scenes, size or timing changed since these pictures were made. Draw the changed shots again with: film render DIR SHOT ... --redo  (or everything: --redo)')
    open(m, 'w').write(now); jobs = {s['id']: [i for i in range(count(s, F['fps'])) if not os.path.exists(f"{out}/{s['id']}/{i:06}.jpg")] for s in T['shots'] if not a.shots or s['id'] in a.shots}; k = sum(map(len, jobs.values()))
    free = shutil.disk_usage(out).free / 1e9; print(f'{k} pictures to draw at {size[0]}x{size[1]}, {n} samples, {a.jobs} at a time; {free:.0f} GB free')
    if k: draw(a.dir, T, {x: L for x, L in jobs.items() if L}, out, size, F['fps'], n, a.jobs)
    print('ALL PICTURES READY')

# ---------------------------------------------------------------- words on the picture
def clock(t): t = max(0, t); return f'{int(t // 3600)}:{int(t % 3600 // 60):02}:{t % 60:05.2f}'
def pieces(text, most):
    out = ['']
    for p in re.findall(r'.+?(?:[.!?:;,\u0964]+["\u201d\u2019]?(?=\s|$)|$)\s*', text):
        if out[-1] and (len(out[-1]) + len(p.strip()) > most or re.search(r'[.!?:\u0964]["\u201d\u2019]?\s*$', out[-1]) and len(out[-1]) > 16): out.append('')
        out[-1] += p
    res = []
    for o in (x.strip() for x in out if x.strip()):
        while len(o) > most: k = o.rfind(' ', 0, max(most // 2, min(most, len(o) // 2 + 8))); k = k if k > 0 else most; res.append(o[:k].strip()); o = o[k:].strip()
        res.append(o)
    return res
def two(o, most):
    if len(o) <= most: return o
    w = o.split(); k = min(range(1, len(w)), key=lambda i: abs(len(' '.join(w[:i])) - len(' '.join(w[i:]))) + (0 if w[i - 1][-1] in ',.:;' else 5)); return ' '.join(w[:k]) + r'\N' + ' '.join(w[k:])
def titles(d, F, T):
    W, H = F['size']; u = min(W, H) / 1080; tall = H > W; f = F['font']; px = lambda x: round(x * u); S = {s['id']: s for s in T['shots']}; ev = []; line = 30 if tall else 44; clean = lambda s: s.replace('{', '(').replace('}', ')').replace('\n', ' ')
    head = f"""[Script Info]
ScriptType: v4.00+
PlayResX: {W}
PlayResY: {H}
WrapStyle: 2
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Cap,{f},{px(56 if tall else 44)},&H00F6F8F8,&H0,&H18000000,&H60000000,-1,0,0,0,100,100,0,0,1,{3.2 * u:.1f},{1.8 * u:.1f},2,{px(60)},{px(60)},{px(300 if tall else 62)},1
Style: Place,{f},{px(38)},&H00FFFFFF,&H0,&H48000000,&H80000000,-1,0,0,0,100,100,{px(5)},0,1,{2 * u:.1f},{u:.1f},7,{px(90)},{px(90)},{px(220 if tall else 82)},1
Style: Title,{f},{px(110 if tall else 130)},&H00FFFFFF,&H0,&H70000000,&H90000000,0,0,0,0,100,100,{px(10)},0,1,{1.5 * u:.1f},{2 * u:.1f},5,{px(60)},{px(60)},0,1
Style: Sub,{f},{px(42)},&H0080CCFF,&H0,&H50000000,&H90000000,0,0,0,0,100,100,{px(4)},0,1,{1.5 * u:.1f},{u:.1f},5,{px(60)},{px(60)},0,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    def put(a, b, st, tx, fx=''): ev.append(f'Dialogue: 0,{clock(a)},{clock(b)},{st},,0,0,0,,{fx}{tx}')
    if F['captions']:
        for l in T['lines']:
            P = pieces(clean(l['text']), line * 2 - 12); w = [len(p) + (9 if p[-1] in '.!?:' else 4) for p in P]; w[-1] = max(1, w[-1] - 8); t = l['start']; D = l['end'] - l['start']
            for i, (p, k) in enumerate(zip(P, w)): e = t + D * k / sum(w); put(t - .05, e + (.35 if i == len(P) - 1 else -.06), 'Cap', two(p, line), r'{\fad(120,140)}'); t = e
    for s in F['shots']:
        q = S[s['id']]
        if s.get('place'): p = s['place'] if isinstance(s['place'], list) else [s['place']]; b = q['start'] + s.get('placeat', .7); put(b, min(b + 4.8, q['end'] - .2), 'Place', clean(p[0]) + (rf'\N{{\fs{px(31)}\fsp{px(1)}\c&H80CCFF&}}' + clean(p[1]) if len(p) > 1 else ''), r'{\fad(600,600)}')
        if s.get('card'):
            c = s['card'] if isinstance(s['card'], list) else [s['card']]; said = [l['end'] for l in T['lines'] if l['shot'] == s['id']]; b = max(said, default=q['start']) + .5; e = q['end'] - .35; y = H * s.get('cardy', .32); x = round(W * s.get('cardx', .5)); n = max(len(c[0]), 1)
            if e - b < 2: print(f"WARNING shot {s['id']}: only {e - b:.1f} s for the title; give it a longer \"tail\" (4 or more)")
            size = min(px(110 if tall else 130), round(W * .86 / n / .78)); put(b, e, 'Title', clean(c[0]), rf'{{\fad(1000,700)\fs{size}\pos({x},{y:.0f})}}')
            if len(c) > 1: put(b + .8, e, 'Sub', clean(c[1]), rf'{{\fad(900,700)\pos({x},{y + size * .95:.0f})}}')
    open(f'{d}/titles.ass', 'w', encoding='utf-8').write(head + '\n'.join(ev) + '\n')
DIP = {'hard': 0, 'fade': .25, 'soft': .5}
def join(d, F, T, P, fps, out, crf, size):
    titles(d, F, T); end = T['total']; cuts = {s['id']: s.get('cut', 'fade') for s in F['shots']}; vf = []
    for s in T['shots'][1:]:
        if cuts[s['id']] not in DIP: die(f"shot {s['id']}: \"cut\" must be hard, fade or soft")
        w = DIP[cuts[s['id']]]; c = s['start']
        if w: vf += [f"fade=t=out:st={c - w:.3f}:d={w}:enable='between(t,{c - w - .02:.3f},{c - .003:.3f})'", f"fade=t=in:st={c - .002:.3f}:d={w}:enable='between(t,{c - .003:.3f},{c + w + .02:.3f})'"]
    vf += ['fade=t=in:st=0:d=1.2', f'fade=t=out:st={end - 1.3:.3f}:d=1.2']; ass = 'titles.ass'; lst = os.path.join(d, 'list.txt')
    open(lst, 'w').write(''.join(f"file '{os.path.abspath(f)}'\nduration {1 / fps:.6f}\n" for _, L in P for f in L)); snd = next((f'audio/{x}.wav' for x in ('mix', 'voice') if os.path.exists(f'{d}/audio/{x}.wav')), None)
    run('ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', 'list.txt', *(['-i', snd] if snd else []), '-filter_complex', f"[0:v]fps={fps},scale={size[0]}:{size[1]}:flags=lanczos:in_range=full:out_range=tv,setsar=1,format=yuv420p,{','.join(vf)},ass={ass}[v]" + (';[1:a]loudnorm=I=-15:TP=-1.5:LRA=11,aresample=48000,aformat=channel_layouts=stereo[a]' if snd else ''), '-map', '[v]', *(['-map', '[a]', '-c:a', 'aac', '-b:a', '224k'] if snd else []), '-r', fps, '-c:v', 'libx264', '-preset', 'medium', '-crf', crf, '-pix_fmt', 'yuv420p', '-color_range', 'tv', '-movflags', '+faststart', '-t', f'{end:.3f}', os.path.abspath(out), cwd=d); os.remove(lst)
def build(a):
    F, T = timeline(a.dir); P = pictures(a.dir, T, F['fps'], 'frames'); 
    if not os.path.exists(f'{a.dir}/audio/mix.wav'): print('WARNING: no audio/mix.wav, so no music. Run "film score" first.')
    from PIL import Image
    have = list(Image.open(P[0][1][0]).size); join(a.dir, F, T, P, F['fps'], f'{a.dir}/film.mp4', 19, F['size'])
    if have != F['size']: print(f'note: pictures are {have[0]}x{have[1]}, scaled to {F["size"][0]}x{F["size"][1]}')
    w, h = small(F, 1280); run('ffmpeg', '-v', 'error', '-y', '-i', f'{a.dir}/film.mp4', '-vf', f'scale={w}:{h}:flags=lanczos', '-c:v', 'libx264', '-preset', 'medium', '-crf', '25', '-maxrate', '2600k', '-bufsize', '5200k', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', f'{a.dir}/film-small.mp4')
    for f in ('film.mp4', 'film-small.mp4'): print('made', f'{a.dir}/{f}', f'{os.path.getsize(a.dir + "/" + f) / 1e6:.0f} MB')
def check(a):
    F, T = timeline(a.dir); f = f'{a.dir}/film.mp4'; ok = True
    if not os.path.exists(f): die('no film.mp4 yet: run "film build"')
    j = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration:stream=codec_type,nb_frames,width,height', '-of', 'json', f], capture_output=True, text=True, check=True).stdout); v = next(s for s in j['streams'] if s['codec_type'] == 'video'); want = sum(count(s, F['fps']) for s in T['shots'])
    def say(good, m): nonlocal ok; ok &= good; print('ok   ' if good else 'WRONG', m)
    say(abs(int(v['nb_frames']) - want) <= 1, f"{v['nb_frames']} pictures, {want} planned; {v['width']}x{v['height']}; {float(j['format']['duration']):.1f} s"); P = pictures(a.dir, T, F['fps'], 'frames')
    with ThreadPoolExecutor(3) as ex:
        A = ex.submit(lambda: subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', f, '-vf', 'scale=320:-2,freezedetect=n=0.0002:d=0.6,blackdetect=d=0.8:pix_th=0.05:pic_th=0.995', '-an', '-f', 'null', '-'], capture_output=True, text=True).stderr)
        B = ex.submit(lambda: subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', f, '-vn', '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr); print('--- shots'); say(jumps(P, F['fps']), 'movement inside the shots'); A, B = A.result(), B.result()
    print('---'); fr = re.findall(r'freeze_start: ([\d.]+)', A); bl = [(float(x), float(y)) for x, y in re.findall(r'black_start:([\d.]+) black_end:([\d.]+)', A)]; bl = [b for b in bl if b[0] > .1 and b[1] < T['total'] - .3]
    say(not fr, 'no frozen pictures' if not fr else f'picture stands still at {", ".join(fr)} s'); say(not bl, 'no black gaps' if not bl else f'black at {bl}'); I = re.findall(r'I:\s+(-?[\d.]+) LUFS', B); pk = re.findall(r'Peak:\s+(-?[\d.]+) dBFS', B)
    if I: say(-18 < float(I[-1]) < -12, f'loudness {I[-1]} LUFS (aim -15)'); say(float(pk[-1]) < -.5, f'peak {pk[-1]} dBFS')
    else: say(False, 'no sound')
    out = f'{a.dir}/check'; shutil.rmtree(out, ignore_errors=True); os.makedirs(out); step = max(1.5, T['total'] / 60); run('ffmpeg', '-v', 'error', '-y', '-i', f, '-vf', f'fps=1/{step},scale=480:-2', f'{out}/%04d.png'); G = sorted(glob.glob(f'{out}/*.png')); print('LOOK AT', *sheet(G, [f'{(i + .5) * step:.0f}s' for i in range(len(G))], f'{out}/sheet.jpg')); [os.remove(g) for g in G]
    print('RESULT:', 'all automatic checks passed; now look at the sheet' if ok else 'something above needs fixing'); sys.exit(0 if ok else 1)
def new(a):
    if os.path.exists(f'{a.dir}/film.json'): die(f'{a.dir} already has a film.json')
    os.makedirs(a.dir, exist_ok=True)
    for f in ('film.json', 'scenes.js'): shutil.copy(f'{HERE}/../examples/lighthouse/{f}', a.dir)
    print(f'{a.dir}: film.json and scenes.js are a small working film. Replace its words and shots with yours.')
def score_(a):
    F, T = timeline(a.dir); import score; score.make(a.dir, F, T)

if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); q = p.add_subparsers(dest='cmd', required=True); cores = os.cpu_count() or 2
    def cmd(name, fn, *extra):
        c = q.add_parser(name); c.add_argument('dir', type=os.path.abspath); c.set_defaults(fn=fn)
        for x, k in extra: c.add_argument(x, **k)
        return c
    pic = [('--size', {}), ('--samples', {'type': int}), ('--jobs', {'type': int, 'default': max(1, min(cores, 8))})]
    cmd('new', new); cmd('voice', voice, ('--draft', {'action': 'store_true'})); cmd('stills', stills, ('what', {'nargs': '*'}), *pic); cmd('animatic', animatic, *pic); cmd('score', score_); cmd('render', render, ('shots', {'nargs': '*'}), ('--redo', {'action': 'store_true'}), *pic); cmd('build', build); cmd('check', check)
    a = p.parse_args(); sys.path.insert(0, HERE); a.fn(a)
