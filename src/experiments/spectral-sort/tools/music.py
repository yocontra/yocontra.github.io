"""Composes and plays the score with synthesized instruments. Original music, no samples.
Run: python3 tools/music.py [song ...]   (needs numpy and ffmpeg)
All songs share one theme and stay near D minor, because the pops climb D minor pentatonic."""
import os, sys, site, wave, subprocess, tempfile, zlib
sys.path.append(site.getusersitepackages())
import numpy as np
SR = 44100; here = os.path.dirname(os.path.abspath(__file__)); OUT = here + '/../game/audio'
NAMES = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
def midi(s):
    n = NAMES[s[0]]; k = 1
    while s[k] in '#b': n += 1 if s[k] == '#' else -1; k += 1
    return n + 12*(int(s[k:]) + 1)
hz = lambda m: 440*2**((m - 69)/12)
CH = {'Dm': (2, 5, 9), 'D7': (2, 6, 9, 0), 'D': (2, 6, 9), 'Gm': (7, 10, 2), 'Gm6': (7, 10, 2, 4), 'A7': (9, 1, 4, 7), 'A': (9, 1, 4), 'Bb': (10, 2, 5), 'Bbm': (10, 1, 5),
      'C': (0, 4, 7), 'C7': (0, 4, 7, 10), 'Cm': (0, 3, 7), 'F': (5, 9, 0), 'Eb': (3, 7, 10), 'Edim': (4, 7, 10), 'E7': (4, 8, 11, 2), 'G#dim': (8, 11, 2, 5), 'Am': (9, 0, 4), 'G': (7, 11, 2), 'F#dim': (6, 9, 0, 3)}

# ---- sound tools
def spec(x, gain):
    n = len(x) + 2048; return np.fft.irfft(np.fft.rfft(x, n)*gain(np.fft.rfftfreq(n, 1/SR)), n)[:len(x)]
def low(x, hi, p=4): return spec(x, lambda k: 1/(1 + (k/hi)**p))
def high(x, lo, p=4): return spec(x, lambda k: 1 - 1/(1 + (k/lo)**p))
def body(x, peaks): return spec(x, lambda k: 1 + sum(g*np.exp(-((k - f)/w)**2) for f, w, g in peaks))
def seed(*a): return np.random.default_rng(zlib.crc32(repr(a).encode()))
def time(d): return np.arange(int(SR*d))/SR
def adsr(n, a, r, d):    # d: held time in seconds, then the release
    t = np.arange(n)/SR; return np.clip(t/a, 0, 1)**.8*np.where(t < d, 1, np.exp(-np.maximum(t - d, 0)/r*4))

# ---- instruments: (midi note, held seconds, loudness 0..1) -> mono
def pluck(m, d, v, ring, bright, damp=.5, pos=.18):
    """A plucked string: each overtone starts with the shape of the plucked string, and high ones end first."""
    f = hz(m); n = int(SR*ring); g = seed('pluck', m, round(v, 1)); k = np.arange(1, min(70, int(SR*.45/f)) + 1)
    S = np.sin(np.pi*k*pos)*k**-(1.75 - 1.05*bright*(.6 + .5*v))*g.uniform(.8, 1.2, len(k))*np.exp(1j*g.uniform(-.6, .6, len(k)))
    t = np.arange(n)/SR; y = np.zeros(n); loss = (1.1 + damp*3)/ring
    for h, a in zip(k, S):
        fh = f*h*np.sqrt(1 + .00011*h*h)
        if fh > 15000: break
        q = loss*(1.6 + .55*damp*h + .010*h*h)*(f/220)**.35
        m_ = min(n, int(SR*min(ring, 9/q))); y[:m_] += np.abs(a)*np.exp(-q*t[:m_])*np.sin(2*np.pi*fh*t[:m_] + np.angle(a))
    y /= np.abs(y).max() + 1e-9; e = np.minimum(1, t/.0015); return y*e*v
def pizz(m, d, v): return body(pluck(m, d, v, .75, .55, 1.0, .22), ((280, 90, 1.6), (460, 120, 1.2), (1100, 400, .5)))*.9
def bass(m, d, v): y = pluck(m, d, v, 1.7, .25, .7, .3); return low(body(y, ((75, 45, 1.4), (150, 60, .7))), 1300)*.75
def harp(m, d, v): return low(pluck(m, d, v, 2.8, .45, .28, .4), 5200)*.8
def harpsi(m, d, v): y = pluck(m, d, v, 1.5, 1.0, .10, .09); n = len(y); k = min(n, int(SR*(d + .25))); y = y[:k]*adsr(k, .001, .22, d); return high(y, 240)*.52
def celesta(m, d, v):
    f = hz(m); t = time(2.4); r = 1.25*(440/f)**.35
    y = sum(a*np.sin(2*np.pi*f*q*t)*np.exp(-t/(r*w)) for q, a, w in ((1, 1, .62), (2.003, .16, .4), (3.98, .34, .16), (6.9, .10, .06), (9.6, .06, .03)))
    return (y + .06*np.exp(-t/.004)*seed(m).standard_normal(len(t)))*np.minimum(1, t/.0012)*v*.72
def musicbox(m, d, v):
    f = hz(m); t = time(2.0); y = sum(a*np.sin(2*np.pi*f*q*t)*np.exp(-t/w) for q, a, w in ((1, 1, .55), (1.004, .4, .5), (5.42, .24, .10), (2.0, .10, .3), (11.3, .06, .02)))
    return y*np.minimum(1, t/.0008)*v*.62
def bow(m, d, v, voices=5, att=.09, rel=.32, tone=2300, vib=1.0):
    """A string section: some players, each a little out of tune and with an own vibrato."""
    f = hz(m); n = int(SR*(d + rel)); t = np.arange(n)/SR; g = seed('bow', m, round(d, 2)); y = np.zeros(n)
    for i in range(voices):
        det = 2**(g.normal(0, 4.5)/1200); rate = g.uniform(4.8, 5.9); dep = .0042*vib*np.clip((t - .15)/.35, 0, 1)
        ph = np.cumsum(f*det*(1 + dep*np.sin(2*np.pi*rate*t + g.uniform(0, 6.28)) + .0009*np.interp(t, np.arange(0, d + rel + .3, .11), g.standard_normal(len(np.arange(0, d + rel + .3, .11))))))/SR + g.random()
        for h in range(1, min(26, int(9000/f)) + 1): y += np.sin(2*np.pi*ph*h)/h**1.05*(.75 if h % 5 == 0 else 1)
    y = body(low(y, tone*(.7 + .5*v), 3), ((290, 70, .6), (560, 130, .5), (1050, 260, .5), (2500, 600, .35)))
    return y*adsr(n, att, rel, d)*v*.42/voices**.62
def strings(m, d, v): return bow(m, d, v, 5, .16, .5, 1900)
def spicc(m, d, v): return bow(m, min(d, .10), v, 4, .012, .16, 3000, 0)*1.5
def cello(m, d, v): return bow(m, d*.94, v, 2, .05, .22, 2100)*1.15
def reed(m, d, v, odd, partials, form, att=.035, breath=.02):
    f = hz(m); n = int(SR*(d + .12)); t = np.arange(n)/SR; g = seed('reed', m, round(d, 2)); vib = 1 + .0035*np.clip((t - .25)/.4, 0, 1)*np.sin(2*np.pi*5.1*t) - .012*np.exp(-t/.03)
    ph = np.cumsum(f*vib)/SR; y = sum(np.sin(2*np.pi*ph*h)*(1 if h % 2 else odd)/h**(1.35 - .3*v) for h in range(1, partials) if f*h < 12000)
    y = body(y, form) + breath*low(g.standard_normal(n), 5000)
    return y*adsr(n, att, .10, d*.93)*v*.34
def clarinet(m, d, v): return low(reed(m, d, v, .16, 18, ((1500, 500, .5),)), 4200)
def bassoon(m, d, v): return low(reed(m, d, v, .9, 26, ((480, 120, 1.6), (1150, 200, .7)), .025), 3200)*.72
def squeeze(m, d, v):    # an accordion with two reeds for each note
    y = sum(reed(m + c/100, d, v, .7, 24, ((750, 250, .7), (2100, 600, .6)), .045, .008) for c in (-7, 8)); return low(y, 5200)*.62
def brass(m, d, v):
    f = hz(m); n = int(SR*(d + .16)); t = np.arange(n)/SR; g = seed('brass', m); y = np.zeros(n); swell = np.clip(t/.07, 0, 1)*(.72 + .28*np.exp(-t/.25))
    for i in range(3):
        ph = np.cumsum(f*2**(g.normal(0, 4)/1200)*(1 - .02*np.exp(-t/.022) + .003*np.clip((t - .3)/.3, 0, 1)*np.sin(2*np.pi*5*t + i)))/SR + g.random()
        for h in range(1, min(22, int(9500/f)) + 1): y += np.sin(2*np.pi*ph*h)*h**-.55*np.exp(-h*f/(500 + 2300*swell*v))
    return y*adsr(n, .03, .14, d*.9)*v*.17
def choir(m, d, v, vowel=((380, 90, 5.0), (820, 130, 2.6), (2600, 300, .5))):
    f = hz(m); n = int(SR*(d + .7)); t = np.arange(n)/SR; g = seed('choir', m, round(d, 2)); y = np.zeros(n)
    for i in range(6):
        vib = .006*np.sin(2*np.pi*g.uniform(4.6, 5.8)*t + g.uniform(0, 6.3))*np.clip(t/.6, 0, 1); ph = np.cumsum(f*2**(g.normal(0, 8)/1200)*(1 + vib))/SR + g.random()
        for h in range(1, min(16, int(5000/f)) + 1): y += np.sin(2*np.pi*ph*h)/h**1.5
    return low(body(y, vowel) + .05*high(low(g.standard_normal(n), 3500), 700), 3400)*adsr(n, .28, .75, d)*v*.052
def theremin(m, d, v, last=None):    # the voice of a ghost: it slides from note to note
    n = int(SR*(d + .18)); t = np.arange(n)/SR; m0 = m if last is None else last; k = m + (m0 - m)*np.exp(-t/.045)
    vib = .30*np.clip((t - .12)/.3, 0, 1)*np.sin(2*np.pi*5.6*t); ph = np.cumsum(hz(k + vib))/SR
    y = np.sin(2*np.pi*ph) + .22*np.sin(4*np.pi*ph) + .10*np.sin(6*np.pi*ph) + .03*np.sin(8*np.pi*ph)
    return y*adsr(n, .06, .2, d*.98)*v*.36
def organ(m, d, v):
    n = int(SR*(d + .2)); t = np.arange(n)/SR; f = hz(m); y = sum(a*(np.sin(2*np.pi*f*h*t + h) + .5*np.sin(2*np.pi*f*h*1.0025*t)) for h, a in ((.5, .5), (1, 1), (2, .7), (3, .28), (4, .35), (6, .14), (8, .16)) if f*h < 12000)
    return y*adsr(n, .03, .16, d*.96)*v*.13

# ---- drums
def hit(name, v):
    g = seed(name); t = time(1.6 if name in ('timp', 'cym', 'boom', 'tri') else .35); w = g.standard_normal(len(t))
    if name == 'timp': return v*(sum(a*np.sin(2*np.pi*73.4*q*t)*np.exp(-t/s) for q, a, s in ((1, 1, .5), (1.5, .55, .33), (1.98, .4, .25), (2.44, .2, .15))) + .3*low(w, 700)*np.exp(-t/.018))*.72
    if name == 'timpA': return v*(sum(a*np.sin(2*np.pi*55*q*t)*np.exp(-t/s) for q, a, s in ((1, 1, .3), (1.5, .55, .2), (1.98, .4, .15))) + .3*low(w, 700)*np.exp(-t/.018))*.72
    if name == 'boom': return v*(np.sin(2*np.pi*np.cumsum(46 + 40*np.exp(-t/.03))/SR)*np.exp(-t/.38) + .25*low(w, 420)*np.exp(-t/.05))*.8
    if name == 'wood': return v*(np.sin(2*np.pi*880*t) + .5*np.sin(2*np.pi*1430*t))*np.exp(-t/.022)*.42
    if name == 'wood2': return v*(np.sin(2*np.pi*640*t) + .5*np.sin(2*np.pi*1060*t))*np.exp(-t/.026)*.42
    if name == 'shake': return v*high(w, 5200)*np.minimum(1, t/.018)*np.exp(-t/.032)*.20
    if name == 'brush': return v*spec(w, lambda k: np.exp(-((k - 3200)/2600)**2))*np.minimum(1, t/.012)*np.exp(-t/.06)*.30
    if name == 'snap': return v*spec(w, lambda k: np.exp(-((k - 2100)/700)**2))*np.exp(-t/.016)*1.0
    if name == 'snare': return v*(high(w, 1400)*np.exp(-t/.07)*.30 + np.sin(2*np.pi*190*t)*np.exp(-t/.05)*.35)
    if name == 'cym': return v*high(w, 3800)*np.minimum(1, t/.004)*np.exp(-t/.42)*.16
    if name == 'tri': return v*sum(np.sin(2*np.pi*f*t + f)*np.exp(-t/s) for f, s in ((4100, .5), (6350, .4), (8720, .25)))*.07
HITS = {}

# ---- the hall and the mix
def hall(seconds=2.3, warm=3800):
    g = np.random.default_rng(11); n = int(SR*seconds); t = np.arange(n)/SR; out = []
    for ear in range(2):
        x = g.standard_normal(n); y = low(x, warm, 2)*np.exp(-t/(seconds*.23)) + .5*low(x, 900, 2)*np.exp(-t/(seconds*.33)); y[:int(.012*SR)] *= .1
        for k in range(9): i = int(SR*(.011 + .0075*k + g.uniform(0, .005))); y[i] += g.choice((-1, 1))*9*.8**k
        out.append(high(y, 160)/np.sqrt((y**2).sum()))
    return out

class Song:
    def __init__(s, bpm, beats, swing=0.0):
        s.beat = 60/bpm; s.beats = beats; s.swing = swing; s.n = int(SR*(beats*s.beat + 3.2)); s.dry = np.zeros((2, s.n)); s.wet = np.zeros((2, s.n)); s.g = np.random.default_rng(int(bpm)); s.cache = {}
    def at(s, b):
        whole = np.floor(b); f = b - whole
        if s.swing and abs(f - .5) < .01: f = .5 + s.swing
        return (whole + f)*s.beat
    def add(s, y, b, gain, pan, wet, human=.007):
        i = max(0, int(SR*(s.at(b) + s.g.normal(0, human)*(b > 0)))); y = y[:max(0, s.n - i)]; l, r = np.cos((pan + 1)*np.pi/4), np.sin((pan + 1)*np.pi/4)
        s.dry[0, i:i+len(y)] += y*gain*l; s.dry[1, i:i+len(y)] += y*gain*r; s.wet[0, i:i+len(y)] += y*gain*wet*(.6*l + .4); s.wet[1, i:i+len(y)] += y*gain*wet*(.6*r + .4)
    def note(s, inst, m, b, d, v, gain, pan, wet, **k):
        key = (inst.__name__, m, round(d, 3), round(v, 1)); d *= s.beat
        if k or key not in s.cache: s.cache[key] = inst(m, d, round(v, 1), **k)
        s.add(s.cache[key], b, gain, pan, wet)
    def tune(s, inst, text, b, gain=1, pan=0, wet=.3, up=0, legato=1.0, v=.8, every=0):
        """text: 'D5:1 F5:.5 r:1'; bars are separated by | (every: check that each bar has this many beats)."""
        last = None
        for bar in text.split('|'):
            start = b
            for w in bar.split():
                p, d = w.split(':'); d = float(d)
                if p != 'r':
                    m = midi(p) + up; loud = min(1, max(.2, v + .10*((b - start) % 2 == 0) + s.g.normal(0, .04)))
                    if inst is theremin: s.note(inst, m, b, d, loud, gain, pan, wet, last=last); last = m
                    else: s.note(inst, m, b, d*legato, loud, gain, pan, wet)
                b += d
            assert not every or abs(b - start - every) < 1e-6, (text, bar, b - start)
        return b
    def drum(s, name, beats, b, gain=1, pan=0, wet=.2):
        for x in beats:
            k, v = x if isinstance(x, tuple) else (x, .8)
            if name not in HITS: HITS[name] = hit(name, 1.0)
            s.add(HITS[name]*v*(1 + s.g.normal(0, .05)), b + k, gain, pan, wet, .004)
    def voicing(s, chord, lo):    # the notes of a chord at or above lo
        return sorted(lo + (c - lo) % 12 for c in CH[chord])
    def pad(s, inst, chords, b, bar, gain, lo=57, v=.6, wet=.5):
        i = 0
        while i < len(chords):    # one long note while the chord stays
            k = i
            while k < len(chords) and chords[k] == chords[i]: k += 1
            for j, m in enumerate(s.voicing(chords[i], lo)): s.note(inst, m, b + i*bar, (k - i)*bar*.98, v, gain, -.55 + 1.1*j/3, wet)
            i = k
    def oom(s, chords, b, bar, low_, high_, gain=1, lo=57, off=(1, 2), fifth=True, v=.7, bassv=.85):
        """Bass on the first beat, chords on the others."""
        for i, c in enumerate(chords):
            root = 38 + (CH[c][0] - 38) % 12; root -= 12*(root > 45); n = root if not (fifth and i % 2) else (root - 5 if root - 5 >= 33 else root + 7)
            s.note(low_, n, b + i*bar, .9, bassv, gain, -.08, .12)
            for o in off:
                for j, m in enumerate(s.voicing(c, lo)): s.note(high_, m, b + i*bar + o, .4, v - .08*(o != off[0]), gain*.42, .25 + .14*j, .22)
    def arp(s, inst, chords, b, bar, order, step, gain, lo=57, pan=-.3, wet=.35, v=.6):
        for i, c in enumerate(chords):
            notes = s.voicing(c, lo); notes = notes[:3] + [x + 12 for x in notes[:3]] + [notes[0] + 24]
            for k, o in enumerate(order): s.note(inst, notes[o], b + i*bar + k*step, step*1.4, v + .12*(k == 0), gain, pan + .06*o, wet)
    def save(s, name, wet=.55, peak=.89, rate='80k'):
        h = hall(); n = s.n + len(h[0]); y = np.array([s.dry[c] for c in range(2)])
        for c in range(2): y[c] += wet*np.fft.irfft(np.fft.rfft(s.wet[c], n)*np.fft.rfft(h[c], n), n)[:s.n]
        y = np.array([high(low(c, 13500, 6), 32) for c in y])
        # A slow, soft compressor, then a soft limit.
        e = np.sqrt(np.convolve((y**2).mean(0), np.ones(9000)/9000, 'same')) + 1e-6; ref = np.percentile(e, 70); y *= (np.maximum(e/ref, .35)**-.35)
        y /= np.percentile(np.abs(y), 99.9); y = np.tanh(y*.95)/np.tanh(1.35)*peak
        end = int(SR*(s.beats*s.beat + 1.6)); y = y[:, :end]; y[:, -int(SR*1.3):] *= np.linspace(1, 0, int(SR*1.3))**1.6
        y = np.clip(y, -.97, .97); path = os.path.join(tempfile.gettempdir(), f'ss_{name}_{os.getpid()}.wav')
        with wave.open(path, 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((y.T*32767).astype('<i2').tobytes())
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', path, '-af', 'loudnorm=I=-17:TP=-1.5:LRA=9', '-ar', '44100', '-b:a', rate, '-map_metadata', '-1', f'{OUT}/{name}.mp3'], check=True); os.remove(path)
        print(name, round(end/SR, 1), 's', os.path.getsize(f'{OUT}/{name}.mp3')//1024, 'KB', flush=True)

# ---- the score. The theme: a fifth down, a leap up, and a sigh (A D F-E-D).
W = lambda s: s.split()
def menu():     # "The Procession": a waltz for a music box, celesta, plucked strings and a small choir
    A = 'A5:2 D6:1|F6:2 E6:.5 D6:.5|Bb5:2 D6:1|C#6:3|D6:1 C#6:1 D6:1|G6:2 Eb6:1|E6:1 C#6:1 A5:1|D6:3'; A_ = W('Dm Bb Gm A7 Dm Eb A7 Dm')
    B = 'C6:2 A5:1|G5:1 A5:1 Bb5:1|D6:2 Bb5:1|A5:3|F5:1 Bb5:1 D6:1|G6:2 F6:1|E6:1 D6:1 B5:1|C#6:2 A5:1'; B_ = W('F C Gm Dm Bb Gm E7 A7')
    C = 'F6:3|F6:2 C#6:1|C6:3|E6:2 C#6:1|D6:2 A5:1|G#5:2 B5:1|Bb5:1 D6:1 G6:1|E6:2 A5:1'; C_ = W('Dm Bbm F A7 Dm G#dim Gm A7')
    low_ = 'D4:2 F4:1|F4:3|D4:2 G4:1|E4:3|F4:2 A4:1|Bb4:2 G4:1|G4:2 E4:1|F4:3'
    s = Song(132, 3*60); b = 0
    s.tune(musicbox, 'A5:1 D6:1 F6:1|E6:3|A5:1 C#6:1 E6:1|D6:3', b, .8, .1, .5, every=3); b += 12
    s.tune(musicbox, A, b, .95, .1, .45, every=3); s.arp(harp, A_, b, 3, (0, 2, 3), 1, .35, 50); b += 24
    s.tune(celesta, A, b, .9, .15, .4); s.tune(musicbox, A, b, .3, -.4, .6, 12); s.oom(A_, b, 3, bass, pizz, .8); s.tune(clarinet, low_, b, .5, -.35, .35, every=3); s.drum('brush', [i*3 + k for i in range(8) for k in (1, 2)], b, .35, .3); b += 24
    s.tune(clarinet, B, b, .85, -.15, .35, -12, every=3); s.oom(B_, b, 3, bass, pizz, .85); s.pad(strings, B_, b, 3, .34); s.drum('brush', [i*3 + k for i in range(8) for k in (1, 2)], b, .35, .3); s.tune(celesta, 'r:2 C7:.5 A6:.5|r:3|r:2 D7:.5 Bb6:.5|r:3|r:2 D7:.5 F7:.5|r:3|r:2 E7:.5 D7:.5|C#7:3', b, .4, .5, .5, every=3); b += 24
    s.pad(choir, C_, b, 3, .8, 53, .7, .7); s.tune(theremin, C, b, .55, .2, .6, -12, every=3); s.arp(harp, C_, b, 3, (0, 1, 2, 3, 4, 3), .5, .5, 50); s.drum('tri', [i*6 for i in range(4)], b, .7, .5, .6); b += 24
    s.tune(strings, A, b, .85, -.2, .45, -12); s.tune(celesta, A, b, .75, .2, .4); s.oom(A_, b, 3, bass, pizz, .95); s.pad(choir, A_, b, 3, .5, 57); s.tune(cello, low_, b, .6, .35, .3, -12); s.drum('brush', [i*3 + k for i in range(8) for k in (1, 2)], b, .45, .3); s.drum('timp', [0, 9, (18, .5), 21], b, .35); b += 24
    s.tune(celesta, B, b, .85, .15, .4); s.tune(strings, B, b, .6, -.2, .45, -12); s.oom(B_, b, 3, bass, pizz, .9); s.pad(strings, B_, b, 3, .35, 50); s.drum('brush', [i*3 + k for i in range(8) for k in (1, 2)], b, .4, .3); b += 24
    s.tune(musicbox, A, b, .95, .1, .5); s.pad(choir, A_, b, 3, .45, 53, .5, .7); s.arp(harp, A_, b, 3, (0, 2, 3), 1, .4, 50); b += 24
    assert b == s.beats, b; s.save('music_menu')

def parlour():  # "Parlour Games": tiptoe pizzicato, a clarinet, a bassoon and finger snaps
    A = 'r:.5 D5:.5 F5:.5 A5:.5 G#5:1 A5:1|F5:.5 D5:.5 r:1 A4:1 r:1|r:.5 G4:.5 Bb4:.5 D5:.5 C#5:1 D5:1|A4:.5 F4:.5 r:1 D4:1 r:1|r:.5 Bb4:.5 D5:.5 F5:.5 E5:1 D5:1|C#5:.5 E5:.5 G5:.5 Bb5:.5 A5:2|F5:.5 E5:.5 D5:.5 C#5:.5 D5:1 A4:1|D5:1 r:1 D6:.5 r:1.5'; A_ = W('Dm Dm Gm Dm Bb A7 Dm A7')
    B = 'Bb5:1.5 A5:.5 G5:1 D5:1|E5:1.5 F5:.5 G5:1 Bb5:1|A5:1.5 G5:.5 F5:1 C5:1|D5:2 r:1 F5:1|G5:1 E5:1 Bb5:1 G5:1|A5:1 G5:1 E5:1 C#5:1|D5:.5 E5:.5 F5:.5 G5:.5 A5:1 D6:1|A5:2 r:2'; B_ = W('Gm C7 F Bb Edim A7 Dm A7')
    run = 'r:3 A3:.5 G3:.5|F3:1 r:3|r:3 D3:.5 E3:.5|F3:1 r:3|r:3 F3:.5 G3:.5|A3:1 r:2 G3:1|F3:1 r:1 A3:1 r:1|D3:1 r:3'
    walk = lambda s, ch, b, g=1: [s.note(bass, 38 + (CH[c][k % 3 if k < 3 else 1] - 38) % 12 - 12*(38 + (CH[c][k % 3 if k < 3 else 1] - 38) % 12 > 46), b + i*4 + k, .8, .75 + .1*(k == 0), g, -.05, .1) for i, c in enumerate(ch) for k in (range(4) if i % 2 else (0, 2))]
    back = lambda s, ch, b, g=.4: [s.note(pizz, m, b + i*4 + k, .3, .6, g, .3 + .1*j, .22) for i, c in enumerate(ch) for k in (1, 3) for j, m in enumerate(s.voicing(c, 60))]
    s = Song(108, 4*44, .13); b = 0
    def feet(n, g=.8): s.drum('snap', [i*4 + k for i in range(n) for k in (1, 3)], b, g*.6, .4, .3); s.drum('shake', [i*.5 for i in range(n*8)], b, g*.5, -.45); s.drum('wood', [(i*8 + 6.5, .6) for i in range(n//2)] + [(i*8 + 7, .5) for i in range(n//2)], b, g*.6, -.3)
    walk(s, W('Dm Dm Dm A7'), b); s.drum('snap', [i*4 + k for i in range(4) for k in (1, 3)], b, .5, .4, .3); b += 16
    s.tune(pizz, A, b, .95, -.2, .25, every=4); walk(s, A_, b); back(s, A_, b); feet(8); b += 32
    s.tune(clarinet, A, b, .8, -.2, .3, 0, .8); s.tune(bassoon, run, b, .8, .3, .25, every=4); walk(s, A_, b); back(s, A_, b); feet(8); b += 32
    s.tune(strings, B, b, .75, -.15, .4, every=4); walk(s, B_, b); back(s, B_, b); feet(8); s.tune(celesta, 'r:3 D7:.5 Bb6:.5|r:4|r:3 C7:.5 A6:.5|r:4|r:3 E7:.5 G6:.5|r:4|r:3 A6:.5 F7:.5|E7:1 C#7:1 A6:2', b, .45, .45, .5, every=4); b += 32
    s.tune(celesta, A, b, .7, .15, .4, 12, 1); s.tune(bassoon, A, b, .7, -.25, .25, -24, .7); walk(s, A_, b); back(s, A_, b, .35); feet(8, .6); b += 32
    s.tune(clarinet, B, b, .75, -.2, .3); s.tune(cello, B, b, .55, .25, .3, -12); s.pad(strings, B_, b, 4, .3); walk(s, B_, b); back(s, B_, b); feet(8); b += 32
    assert b == s.beats, b; s.save('music_a')

def tango():    # "Tango for Two Sheets": accordion, plucked bass, strings with short bows
    A = 'D5:1.5 C#5:.5 D5:1 G5:1|Bb5:1.5 A5:.5 G5:2|F#5:1.5 G5:.5 A5:1 C6:1|Bb5:1 A5:1 F#5:1 D5:1|Eb5:1.5 D5:.5 C5:1 A5:1|G5:1 F#5:1 D5:2|C5:.5 D5:.5 Eb5:.5 F#5:.5 A5:1 F#5:1|G5:2 r:2'; A_ = W('Gm Gm D7 D7 Cm D7 D7 Gm')
    B = 'F5:2 D5:1 Bb4:1|C5:1.5 D5:.5 F5:2|G5:2 Eb5:1 C5:1|D5:3 r:1|Eb5:1 G5:1 Bb5:1 G5:1|F5:1 A5:1 D6:2|C6:1 Bb5:1 A5:1 G5:1|F#5:2 A5:1 D5:1'; B_ = W('Bb F Cm Gm Eb Dm Cm D7')
    dark = 'G3:3 A3:1|Bb3:3 G3:1|A3:3 C4:1|D4:3 C4:1|C4:3 Eb4:1|D4:3 A3:1|F#3:2 A3:2|G3:4'
    s = Song(116, 4*44); b = 0
    def beat(ch, g=1, stab=True):
        for i, c in enumerate(ch):
            root = 38 + (CH[c][0] - 38) % 12; root -= 12*(root > 45); five = root + 7
            for k, n, v in ((0, root, .9), (1.5, five, .6), (2, root + 12, .7), (3, five, .65)): s.note(bass, n, b + i*4 + k, .7, v, g*.9, -.05, .12)
            if stab:
                for k in (0, 1.5, 2, 3):
                    for j, m in enumerate(s.voicing(c, 55)): s.note(spicc, m, b + i*4 + k, .2, .75 if k in (0, 2) else .5, g*.34, .15 + .2*j, .25)
        s.drum('wood', [i*4 + k for i in range(len(ch)) for k in (1.5, 3)], b, .35, .4); s.drum('brush', [i*4 + k for i in range(len(ch)) for k in (0, 1, 2, 3)], b, .45, -.35); s.drum('snare', [(i*4 + 3.5, .35) for i in range(1, len(ch), 2)], b, .5, .2)
    beat(W('Gm Gm D7 D7')); b += 16
    s.tune(squeeze, A, b, .85, -.12, .3, every=4); beat(A_); b += 32
    s.tune(squeeze, A, b, .7, -.12, .3); s.tune(strings, A, b, .5, .2, .4, 12); s.tune(cello, dark, b, .7, .35, .3, every=4); beat(A_); b += 32
    s.tune(clarinet, B, b, .85, -.1, .35, every=4); s.pad(strings, B_, b, 4, .32); beat(B_, .85, False); s.arp(harpsi, B_, b, 4, (0, 1, 2, 3, 2, 1, 2, 1), .5, .32, 55, .4); b += 32
    s.tune(harpsi, A, b, .9, -.2, .3); s.tune(cello, dark, b, .6, .3, .3); beat(A_, .9); b += 32
    s.tune(squeeze, B, b, .75, -.12, .3); s.tune(strings, B, b, .6, .2, .4); beat(B_); s.pad(choir, B_, b, 4, .4, 53); b += 32
    assert b == s.beats, b; s.save('music_b')

def below():    # "Under the House": harp, theremin and choir, for the rooms where nobody goes
    A = 'A4:3 D5:3|F5:4 E5:1 D5:1|D5:3 Bb4:3|C#5:6|D5:3 E5:3|F5:3 A5:3|G5:2 F5:2 E5:2|E5:3 C#5:3'; A_ = W('Dm Bb Gm A7 Dm F Edim A7')
    B = 'Bb5:3 A5:2 G5:1|A5:3 F5:3|G5:3 F5:2 Eb5:1|D5:6|E5:3 G5:3|F5:3 D5:3|E5:2 F5:2 C#5:2|D5:6'; B_ = W('Gm Dm Eb Bb Gm6 Dm A7 Dm')
    s = Song(168, 6*40); b = 0; O = (0, 2, 3, 4, 3, 2)
    def pulse(n, g=1): s.drum('boom', [(i*6 + k, v) for i in range(n) for k, v in ((0, .9), (3, .45))], b, .6*g, 0, .35); s.drum('wood2', [(i*12 + 10, .5) for i in range(n//2)] + [(i*12 + 11, .35) for i in range(n//2)], b, .4, .45, .7); s.drum('shake', [i*3 + 2 for i in range(n*2)], b, .4*g, -.4, .4)
    s.arp(harp, W('Dm Dm Bb A7'), b, 6, O, 1, .75, 50); s.drum('boom', [i*6 for i in range(4)], b, .6, 0, .4); s.pad(choir, W('Dm Dm Bb A7'), b, 6, .5, 50); b += 24
    s.arp(harp, A_, b, 6, O, 1, .75, 50); s.tune(theremin, A, b, .7, .1, .5, every=6); pulse(8, .8); s.oom(A_, b, 6, bass, pizz, .7, off=(3,), fifth=False); b += 48
    s.arp(harp, A_, b, 6, O, 1, .7, 50); s.tune(cello, A, b, .95, -.2, .4, -12); s.tune(celesta, A, b, .4, .4, .6, 12); s.pad(choir, A_, b, 6, .65, 53); pulse(8); s.oom(A_, b, 6, bass, pizz, .7, off=(3,), fifth=False); b += 48
    s.arp(harp, B_, b, 6, O, 1, .7, 50); s.tune(theremin, B, b, .65, .1, .5, every=6); s.pad(strings, B_, b, 6, .45, 50); pulse(8); s.oom(B_, b, 6, bass, pizz, .75, off=(3,), fifth=False); b += 48
    s.arp(celesta, A_, b, 6, O, 1, .42, 62, .3, .5); s.tune(clarinet, A, b, .8, -.15, .4, -12); s.pad(choir, A_, b, 6, .55, 50); s.drum('boom', [i*6 for i in range(8)], b, .5, 0, .4); b += 48
    s.arp(harp, W('Gm Dm A7 Dm'), b, 6, O, 1, .7, 50); s.tune(theremin, 'Bb5:3 G5:3|A5:3 F5:3|E5:3 C#5:3|D5:6', b, .55, .1, .6, every=6); s.pad(strings, W('Gm Dm A7 Dm'), b, 6, .4, 50); s.drum('boom', [i*6 for i in range(4)], b, .5, 0, .4); b += 24
    assert b == s.beats, b; s.save('music_c')

def ball():     # "The Last Ball": a fast waltz with harpsichord runs and a full string section
    A = 'D5:.5 E5:.5 F5:.5 G5:.5 A5:.5 C#6:.5|D6:2 A5:1|Bb5:.5 A5:.5 G5:.5 F5:.5 E5:.5 D5:.5|C#5:2 A4:1|E5:.5 F5:.5 G5:.5 A5:.5 Bb5:.5 C#6:.5|E6:2 C#6:1|D6:.5 C#6:.5 D6:.5 A5:.5 F5:.5 A5:.5|D5:2 r:1'; A_ = W('Dm Dm Gm A7 A7 A7 Dm Dm')
    B = 'F6:3|E6:1 F6:1 D6:1|C6:3|A5:3|Bb5:2 D6:1|F6:2 G6:1|E6:1 D6:1 C#6:1|A5:3'; B_ = W('Bb Bb F F Gm Gm A7 A7')
    C = 'A5:2 D6:1|F6:2 E6:.5 D6:.5|Bb5:2 D6:1|C#6:3|D6:1 C#6:1 D6:1|G6:2 Eb6:1|E6:1 C#6:1 A5:1|D6:3'; C_ = W('Dm Bb Gm A7 Dm Eb A7 Dm')
    s = Song(176, 3*76); b = 0
    def dance(ch, g=1): s.oom(ch, b, 3, bass, pizz, .95*g); s.drum('brush', [i*3 + k for i in range(len(ch)) for k in (1, 2)], b, .5*g, .3); s.drum('timp', [(i*3, .8 if i % 4 == 0 else .4) for i in range(0, len(ch), 2)], b, .4*g, -.1, .3); s.drum('tri', [i*12 for i in range(len(ch)//4)], b, .6*g, .5, .5)
    dance(W('Dm Dm A7 A7'), .8); b += 12
    for k in range(2): s.tune(harpsi, A, b, .95, -.15, .3, every=3); dance(A_, .9); (s.tune(harpsi, A, b, .4, .35, .3, -12), s.pad(strings, A_, b, 3, .3)) if k else None; b += 24
    for k in range(2): s.tune(strings, B, b, 1.0, -.2, .45, -12*k, every=3); s.tune(celesta, B, b, .45, .35, .45); dance(B_); s.pad(choir, B_, b, 3, .5, 53); b += 24
    s.tune(clarinet, A, b, .7, -.2, .3, 0, .85); s.tune(harpsi, A, b, .7, .15, .3); s.tune(cello, 'D3:3|F3:3|G3:3|A3:3|E3:3|G3:3|F3:3|D3:3', b, .8, .3, .3, every=3); dance(A_); b += 24
    s.tune(brass, C, b, .75, .1, .4, -12); s.tune(strings, C, b, 1.0, -.2, .45); dance(C_, 1.1); s.arp(harpsi, C_, b, 3, (0, 1, 2, 3, 2, 1), .5, .35, 62, .4); s.drum('cym', [0, 12], b, .8, .2, .4); b += 24
    s.tune(theremin, C, b, .5, .15, .55, -12); s.arp(harp, C_, b, 3, (0, 1, 2, 3, 4, 3), .5, .6, 50); s.pad(choir, C_, b, 3, .6, 53); b += 24
    s.tune(harpsi, A, b, .9, -.15, .3); s.tune(strings, A, b, .5, .2, .4, 0, .9); dance(A_); b += 24
    s.tune(strings, B, b, 1.0, -.2, .45); s.tune(brass, B, b, .4, .2, .4, -12); dance(B_, 1.1); s.pad(choir, B_, b, 3, .55, 53); b += 24
    assert b == s.beats, b; s.save('music_d')

def host():     # "The Host Arrives": a march for organ, brass, drums and low strings
    A = 'D4:1.5 D4:.5 F4:1 A4:1|G#4:2 A4:2|Bb4:1.5 A4:.5 F4:1 D4:1|C#4:3 A3:1|D4:1.5 E4:.5 F4:1 G4:1|A4:2 C5:2|Bb4:1 G4:1 E4:1 G4:1|A4:4'; A_ = W('Dm Dm Bb A7 Dm F Edim A7')
    B = 'D5:2 A4:1 D5:1|F5:3 E5:.5 D5:.5|Bb4:2 G4:1 Bb4:1|C#5:4|D5:2 A4:1 D5:1|G5:3 Eb5:1|E5:1.5 D5:.5 C#5:1 A4:1|D5:3 r:1'; B_ = W('Dm Bb Gm A7 Dm Eb A7 Dm')
    s = Song(138, 4*44); b = 0
    def march(ch, g=1):
        for i, c in enumerate(ch):
            root = 38 + (CH[c][0] - 38) % 12
            for k in range(8): s.note(spicc, root if k % 4 != 3 else root + (1 if c == 'Dm' else 0), b + i*4 + k*.5, .2, .9 if k % 4 == 0 else .6, g*.95, -.3, .2); s.note(spicc, root + 12, b + i*4 + k*.5, .2, .55, g*.4, .3, .2)
            s.note(bass, root - 12*(root > 45), b + i*4, 1.6, .9, g*.8, 0, .1)
        s.drum('timp', [(i*4 + k, v) for i, c in enumerate(ch) for k, v in ((0, .95), (2.5, .5), (3, .7)) if c not in ('A7',)], b, .6*g, -.15, .3); s.drum('timpA', [(i*4 + k, v) for i, c in enumerate(ch) for k, v in ((0, .95), (2.5, .5), (3, .7)) if c == 'A7'], b, .75*g, -.15, .3)
        s.drum('snare', [(i*4 + k, v) for i in range(len(ch)) for k, v in ((1, .8), (2.75, .3), (3, .8), (3.5, .4))], b, .55*g, .2, .25)
    march(W('Dm Dm Dm A7'), .85); b += 16
    s.tune(brass, A, b, .95, .1, .4, every=4); march(A_); b += 32
    s.tune(brass, A, b, .9, .1, .4); s.tune(organ, A, b, .8, -.1, .45, 12); march(A_); s.pad(choir, A_, b, 4, .6, 50, .8); b += 32
    s.tune(strings, B, b, 1.0, -.2, .4, every=4); s.tune(organ, B, b, .55, .1, .45); march(B_); s.pad(strings, B_, b, 4, .35, 50); s.drum('cym', [0, 16], b, .9, .2, .4); b += 32
    s.pad(organ, A_, b, 4, .5, 50, .7); s.tune(bassoon, A, b, 1.0, -.2, .3, -12); s.tune(celesta, A, b, .5, .35, .5, 24); s.drum('timp', [(i*4, .6) for i in range(8)], b, .5, 0, .35); s.drum('wood2', [i*4 + k for i in range(8) for k in (1, 2, 3)], b, .5, .35, .4); b += 32
    s.tune(brass, B, b, .95, .1, .4); s.tune(strings, B, b, .8, -.2, .4, 12); march(B_, 1.05); s.pad(choir, B_, b, 4, .7, 53, .8); s.drum('cym', [0, 16], b, 1, .2, .4); b += 32
    assert b == s.beats, b; s.save('music_boss')

SONGS = {'menu': menu, 'parlour': parlour, 'tango': tango, 'below': below, 'ball': ball, 'host': host}
if __name__ == '__main__':
    for name in sys.argv[1:] or SONGS: SONGS[name]()
