"""The score. Everything grows from the five notes of the Singing Stones: G D B D G.
python3 tools/music.py [track ...]   needs fluidsynth, ffmpeg and a General MIDI soundfont (MuseScore_General, MIT licence).
Each piece is written as two stems of the same length (calm, and a fuller one the game fades in) and cut so it loops."""
import numpy as np, re, sys, os, json, random, struct, subprocess, tempfile
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'music'); SF = next(p for p in ['/usr/share/sounds/sf3/MuseScore_General_Full.sf3', '/usr/share/sounds/sf2/FluidR3_GM.sf2'] if os.path.exists(p))
HARP, FLUTE, CLAR, OBOE, BSN, PIZZ, STR, SLOW, VLN, VLA, VC, CB, HORN, BRASS, TUBA, TPT, CEL, GLOCK, VIB, MAR, GTR, CHOIR, OOH, TIMP, BELLS, OCA, PAN, REC, ACC, FID, TAIKO, WOOD, TREM = 46, 73, 71, 68, 70, 45, 48, 49, 40, 41, 42, 43, 60, 61, 58, 56, 8, 9, 11, 12, 24, 52, 53, 47, 14, 79, 75, 74, 21, 110, 116, 115, 44
LOUD = {False: -19.0, True: -24.5}
N = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
def pitch(s):
    v, i = N[s[0]], 1
    while s[i] in '#b': v += 1 if s[i] == '#' else -1; i += 1
    return v + 12 * (int(s[i:]) + 1)
Q = {'': (0, 4, 7), 'm': (0, 3, 7), '7': (0, 4, 7, 10), 'm7': (0, 3, 7, 10), 'M7': (0, 4, 7, 11), 'sus': (0, 5, 7), 'add': (0, 4, 7, 14), 'madd': (0, 3, 7, 14), 'dim': (0, 3, 6), '6': (0, 4, 7, 9)}
def chord(s):
    b = None
    if '/' in s: s, b = s.split('/')
    k = 2 if len(s) > 1 and s[1] in '#b' else 1; r = pitch(s[:k] + '0') % 12; return r, [(r + x) % 12 for x in Q[s[k:]]], (pitch(b + '0') % 12 if b else r)
def voicing(ch, lo, hi, n, prev=None):
    pcs = ch[1]; best = None; al = [x for x in range(lo, hi + 1) if x % 12 in pcs]
    for i in range(len(al)):
        v = al[i:i + n]
        if len(v) < n: break
        c = sum(abs(a - b) for a, b in zip(v, prev)) if prev else abs(sum(v) / n - (lo + hi) / 2) * 3; c += 0 if len({x % 12 for x in v}) >= min(3, n) else 12
        if best is None or c < best[0]: best = (c, v)
    return best[1]
class Part:
    def __init__(s, prog, pan=64, vol=92, rev=60, full=False, hum=.012): s.prog, s.pan, s.vol, s.rev, s.full, s.hum, s.n, s.cc = prog, pan, vol, rev, full, hum, [], []
    def note(s, t, d, k, v): s.n.append((t, d, k, v)); return s
class Piece:
    def __init__(s, id, bpm, beats, chords, seed=1): s.id, s.bpm, s.beats, s.ch, s.parts, s.R = id, bpm, beats, chords.split(), [], random.Random(seed); s.bars = len(s.ch); s.len = s.bars * beats * 60 / bpm
    def part(s, prog, **k): x = Part(prog, **k); s.parts.append(x); return x
    def mel(s, P, bar, txt, v=80, oct=0, leg=.96, swell=True):
        """'G4:2 D5 | B5:2 D6' notes with lengths in beats; '-' rests; bars are only for reading."""
        t = bar * s.beats; toks = [x for x in txt.split() if x != '|']; pos = 0; tot = sum(float(x.split(':')[1]) if ':' in x else 1 for x in toks)
        for x in toks:
            a, *b = x.split(':'); d = float(b[0]) if b else 1
            if a != '-':
                k = pos / max(1, tot); ph = (pos % (4 * s.beats)) / (4 * s.beats); dyn = 1 + (.12 * (1 - abs(2 * ph - 1)) - .04 if swell else 0); P.note(t + pos, d * leg, pitch(a) + 12 * oct, int(v * dyn + (4 if pos % s.beats == 0 else 0)))
            pos += d
        return s
    def pads(s, P, b0, b1, lo=52, hi=74, n=4, v=58, every=1):
        prev = None; b = b0
        while b < b1:
            e = b + 1
            while e < b1 and s.ch[e] == s.ch[b] and e - b < 2: e += 1
            prev = voicing(chord(s.ch[b]), lo, hi, n, prev); [P.note(b * s.beats, (e - b) * s.beats * 1.02, k, v) for k in prev]; b = e
    def bass(s, P, b0, b1, pat=((0, None),), lo=33, v=70, fifth=False):
        for b in range(b0, b1):
            r = chord(s.ch[b]); k = lo + (r[2] - lo) % 12
            for q in pat: o, d = q[0], q[1] or s.beats; kk = k + (7 if len(q) > 2 and q[2] == 5 else 12 if len(q) > 2 and q[2] == 8 else 0); P.note(b * s.beats + o, d * .95, kk, v - (0 if o == 0 else 8))
    def arp(s, P, b0, b1, idx, step, lo=55, hi=86, v=56, ring=2.0, n=6):
        prev = None
        for b in range(b0, b1):
            prev = voicing(chord(s.ch[b]), lo, hi, n, prev); 
            for i, q in enumerate(idx):
                if q is not None: P.note(b * s.beats + i * step, ring, prev[q % n], v + (8 if i == 0 else 0) - (i % 2) * 4)
    def stab(s, P, b0, b1, offs, lo=55, hi=76, n=3, v=56, d=.4):
        prev = None
        for b in range(b0, b1):
            prev = voicing(chord(s.ch[b]), lo, hi, n, prev)
            for o in offs: [P.note(b * s.beats + o, d, k, v) for k in prev]
    def drum(s, P, b0, b1, hits, every=1):
        for b in range(b0, b1, every): [P.note(b * s.beats + o, .3, k, v) for o, k, v in hits]
    def swell(s, P, b, bars=1, a=50, z=110):
        for i in range(17): P.cc.append(((b + bars * i / 16) * s.beats, 11, int(a + (z - a) * i / 16)))
    def midi(s, full, path):
        tpq = 480; T = [(0, b'\xff\x51\x03' + struct.pack('>I', int(6e7 / s.bpm))[1:])]; ch = 0; R = random.Random(7); L = s.bars * s.beats
        for P in [x for x in s.parts if x.full == full]:
            dr = P.prog == 'DR'; c = 9 if dr else ch; 
            if not dr: ch += 1; ch += ch == 9
            assert c < 16; T += [(0, bytes([0xC0 | c, 0 if dr else P.prog])), (0, bytes([0xB0 | c, 7, P.vol])), (0, bytes([0xB0 | c, 10, P.pan])), (0, bytes([0xB0 | c, 91, P.rev])), (0, bytes([0xB0 | c, 11, 110]))]
            J = [(R.gauss(0, P.hum) * s.bpm / 60, R.gauss(0, 3)) for _ in P.n]
            for rep in range(3):
                for t, n, v in P.cc: T.append((int((t + rep * L) * tpq), bytes([0xB0 | c, n, max(0, min(127, v))])))
                for (t, d, k, v), (j, dv) in zip(P.n, J): a = max(0, int((t + rep * L + j) * tpq)); T.append((a, bytes([0x90 | c, k, max(1, min(127, int(v + dv)))]))); T.append((a + max(40, int(d * tpq)), bytes([0x80 | c, k, 0])))
        T.sort(key=lambda e: (e[0], 0 if e[1][0] >> 4 == 8 else 1)); o = b''; last = 0
        for t, m in T:
            x = t - last; last = t; vl = bytes([x & 127]); x >>= 7
            while x: vl = bytes([(x & 127) | 128]) + vl; x >>= 7
            o += vl + m
        o += b'\x00\xff\x2f\x00'; open(path, 'wb').write(b'MThd' + struct.pack('>IHHH', 6, 0, 1, tpq) + b'MTrk' + struct.pack('>I', len(o)) + o)
    def render(s):
        d = tempfile.mkdtemp()
        for full in (False, True):
            m = f'{d}/{full}.mid'; s.midi(full, m); subprocess.run(['fluidsynth', '-ni', '-q', '-g', '0.55', '-r', '44100', '-o', 'synth.reverb.room-size=0.78', '-o', 'synth.reverb.level=0.75', '-o', 'synth.reverb.width=60', '-o', 'synth.reverb.damp=0.35', '-o', 'synth.chorus.active=0', '-o', 'synth.polyphony=512', '-F', f'{d}/{full}.wav', SF, m], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

            lufs = lambda f: float(re.findall(r'I:\s+(-?[\d.]+) LUFS', subprocess.run(['ffmpeg', '-hide_banner', '-i', f, '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr)[-1])
            x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{d}/{full}.wav', '-af', 'highpass=f=32,equalizer=f=300:t=q:w=1:g=-1.5,equalizer=f=7500:t=h:w=4000:g=1.5', '-f', 'f32le', '-ac', '2', '-ar', '44100', '-'], capture_output=True, check=True).stdout, np.float32).reshape(-1, 2)
            n, h, c = round(s.len * 44100), 11025, 5292; y = x[n - h:2 * n + 26460].copy(); k = np.sin(np.linspace(0, np.pi / 2, c))[:, None]; e = h + n  # second time round, with a breath either side
            y[e - c:e] = y[e - c:e] * np.sqrt(1 - k ** 2) + y[h - c:h] * k; y[e:e + 26460] = y[h:h + 26460]; wav = f'{d}/cut.wav'; enc = lambda q, o, *a: subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '2', '-ar', '44100', '-i', '-', *a, o], input=q.astype(np.float32).tobytes(), check=True)
            enc(y, wav); g = LOUD[full] + s.lift * full - lufs(wav); y = np.tanh(y * 10 ** (g / 20)); enc(y, f'{OUT}/{s.id}{"-full" if full else ""}.mp3', '-codec:a', 'libmp3lame', '-b:a', '96k')
        return s.len

# ---- the tune ----
A1 = 'G4:2 D5 | B5:2 D6 | G5:3 | E5 F#5 G5 | A5:2 G5 | F#5:2 D5 | E5:2 D5 | D5:3'
A2 = 'G4:2 D5 | B5:2 D6 | E6:2 D6 | B5:3 | C6 B5 A5 | A5:2 F#5 | G5:3 | G5:2 -'
B1 = 'E5:2 G5 | B5:3 | A5:2 G5 | D5:3 | E5:2 G5 | C6:2 B5 | A5:3 | A5:2 -'
CA1, CA2, CB1 = 'G G/B Cadd C Am7 D C D', 'G Em C G/B Am7 D7 G Gsus', 'Em Bm C G C Am7 Dsus D'
def title():
    s = Piece('title', 84, 3, ' '.join([CA1, CA2, CB1, CA2])); h = s.part(HARP, pan=44, vol=88, rev=80); s.arp(h, 0, 32, [0, 2, 3, 5, 3, 2], .5, 48, 84, 52); st = s.part(SLOW, vol=66, rev=80); s.pads(st, 0, 32, 50, 72, 4, 46); cb = s.part(CB, vol=74); s.bass(cb, 8, 32, lo=31, v=54)
    f = s.part(FLUTE, pan=74, vol=88, rev=80); s.mel(f, 0, A1, 74); c = s.part(CEL, pan=84, vol=74, rev=90); s.mel(c, 8, A2, 58, 0); s.mel(f, 8, A2, 72); v = s.part(VLN, pan=52, vol=78, rev=80); s.mel(v, 16, B1, 74); hn = s.part(HORN, pan=54, vol=66, rev=90); s.mel(hn, 16, 'B3:3 | D4:3 | C4:3 | B3:3 | C4:3 | E4:3 | D4:3 | F#4:3', 52); s.mel(f, 24, A2, 80); s.mel(v, 24, 'B4:3 | B4:3 | C5:3 | D5:3 | E5:3 | C5:3 | B4:3 | B4:3', 62)
    ch = s.part(OOH, full=True, vol=66, rev=100); s.pads(ch, 0, 32, 55, 76, 3, 44); g = s.part(GLOCK, full=True, pan=90, vol=56, rev=90); s.mel(g, 8, A2, 48, 0); return s
def village():
    ch = ' '.join([CA1, CA2, CB1, CA2, 'C D Bm Em C D G G7', 'C D Bm Em Am7 C Dsus D7', CA1, CA2]); s = Piece('village', 138, 3, ch); g = s.part(GTR, pan=42, vol=84); s.arp(g, 0, 64, [0, 3, 2, 4, 3, 2], .5, 48, 79, 58, 1.2); pz = s.part(PIZZ, pan=70, vol=84); s.bass(pz, 0, 64, ((0, 1), (2, .6, 5)), 40, 68); s.stab(pz, 8, 64, [1, 2], 55, 74, 3, 44, .3)
    cl = s.part(CLAR, pan=54, vol=80); fl = s.part(FLUTE, pan=78, vol=84); s.mel(cl, 0, A1, 74, 0); s.mel(fl, 8, A2, 76); ob = s.part(OBOE, pan=48, vol=74); s.mel(ob, 16, B1, 72); s.mel(fl, 24, A2, 78); s.mel(cl, 24, 'B4 D5 B4 | E5 D5 B4 | C5 E5 C5 | D5 B4 D5 | E5 D5 C5 | A4 B4 C5 | B4 D5 B4 | G4:2 -', 58, 0, .7)
    s.mel(fl, 32, 'E5 G5 C6 | A5:2 F#5 | D5 F#5 B5 | G5:2 E5 | E5 G5 C6 | D6:2 A5 | B5:3 | B5 A5 G5', 78, 0, .85); s.mel(ob, 40, 'E5 G5 C6 | A5:2 F#5 | D5 F#5 B5 | G5:2 E5 | C5 E5 A5 | G5 E5 C5 | A4 D5 G5 | F#5:2 -', 72, 0, .85); s.mel(cl, 48, A1, 74); s.mel(fl, 56, A2, 80); s.mel(ob, 48, 'B4:3 | D5:3 | E5:3 | C5:3 | C5:3 | A4:3 | G4:3 | F#4:3', 54)
    st = s.part(STR, full=True, vol=62, rev=70); s.pads(st, 0, 64, 52, 74, 4, 48); gl = s.part(GLOCK, full=True, pan=92, vol=62, rev=80); s.mel(gl, 8, A2, 50, 0, .5); s.mel(gl, 24, A2, 54, 0, .5); s.mel(gl, 56, A2, 54, 0, .5); d = s.part('DR', full=True, vol=66); s.drum(d, 0, 64, [(0, 54, 40), (1, 70, 30), (2, 54, 34), (1.5, 70, 22)]); s.drum(d, 0, 64, [(0, 81, 38)], 4); fd = s.part(VLN, full=True, pan=40, vol=66); s.mel(fd, 32, 'C5:2 E5 | D5:3 | B4:2 D5 | B4:3 | C5:2 E5 | F#5:3 | G5:3 | F5:3 | E5:3 | D5:3 | D5:3 | B4:3 | A4:3 | G4:3 | G4:3 | A4:3', 58); return s
def dusk():
    s = Piece('dusk', 66, 3, 'Em C G D/F# Em Am7 Bm Bm C G/B Am7 Em C D Gadd Gadd Em C G D/F# Em Am7 Bm Em'); c = s.part(CEL, pan=80, vol=80, rev=100); s.arp(c, 0, 24, [0, None, 3, None, 5, 4], .5, 60, 91, 46, 2.4); st = s.part(SLOW, vol=76, rev=90); s.pads(st, 0, 24, 48, 72, 4, 50); vc = s.part(VC, pan=60, vol=86, rev=80); s.mel(vc, 0, 'E3:2 B3 | G4:2 B4 | D4:3 | A3 B3 D4 | E4:2 G4 | E4:2 C4 | D4:3 | B3:3', 74); f = s.part(OBOE, pan=50, vol=74, rev=90); s.mel(f, 8, 'G4:2 D5 | B5:2 D6 | C6:2 A5 | B5:3 | E5:2 G5 | F#5:2 D5 | G5:3 | G5:3', 66); s.mel(vc, 16, 'E3:2 B3 | G4:2 B4 | D4:3 | A3 B3 D4 | E4:2 G4 | E4:2 C4 | B3:3 | E3:3', 72); b = s.part(CB, vol=70); s.bass(b, 0, 24, lo=28, v=48)
    o = s.part(CHOIR, full=True, vol=66, rev=110); s.pads(o, 0, 24, 55, 74, 4, 46); h = s.part(HARP, full=True, pan=40, vol=74, rev=90); s.arp(h, 0, 24, [0, 1, 2, 3, 4, 5], .5, 45, 84, 46, 2.5); return s
def mountains():
    s = Piece('mountains', 96, 4, 'Em Em Em G Em Em Am Bm G D Em C Am7 C Bsus B7 C D Em Em C D G G Am Bm C D Em D Em Em'); lo = s.part(STR, pan=70, vol=66); 
    for b in range(32): r = chord(s.ch[b]); k = 40 + (r[2] - 40) % 12; [lo.note(b * 4 + i * .5, .42, k + (0, 7, 12, 7, 0, 7, 12, 7)[i], 56 + (8 if i in (0, 3, 6) else 0)) for i in range(8)]
    cb = s.part(CB, vol=84); s.bass(cb, 0, 32, ((0, 3), (3, 1)), 28, 66); hn = s.part(HORN, pan=50, vol=88, rev=90); s.mel(hn, 0, '-:4 | -:4 | E3:2 B3:2 | G4:3 B4 | E4:4 | -:2 D4 E4 | C4:3 B3 | B3:4', 80); oc = s.part(PAN, pan=82, vol=84, rev=100); s.mel(oc, 8, 'B4:1.5 D5:.5 G5:2 | F#5:3 D5 | E5:1.5 G5:.5 B5:2 | A5:2 G5:2 | E5:1.5 C5:.5 A4:2 | G4:2 A4 C5 | B4:4 | B4:3 -', 76); s.mel(oc, 24, 'A4:1.5 C5:.5 E5:2 | D5:3 B4 | C5:1.5 E5:.5 G5:2 | F#5:2 A5:2 | B5:3 G5 | F#5:2 D5:2 | E5:4 | E5:3 -', 78); s.mel(hn, 16, 'G3:2 E4:2 | D4:3 F#4 | E4:4 | -:2 B3 D4 | E4:3 G4 | F#4:2 A4:2 | G4:4 | -:4', 80); pd = s.part(SLOW, vol=52, rev=90); s.pads(pd, 0, 32, 52, 72, 3, 44)
    tk = s.part(TAIKO, full=True, vol=84, rev=70); s.drum(tk, 0, 32, [(0, 45, 74), (1.5, 45, 46), (3, 45, 58), (3.5, 45, 42)]); d = s.part('DR', full=True, vol=62); s.drum(d, 0, 32, [(i * .5, 70, 26 + (12 if i % 2 else 0)) for i in range(8)]); s.drum(d, 0, 32, [(0, 64, 44), (1.5, 63, 40), (2.5, 63, 36), (3, 64, 44)]); vn = s.part(STR, full=True, pan=46, vol=70, rev=80); s.mel(vn, 0, 'E5:4 | D5:4 | E5:4 | F#5:4 | G5:4 | B5:4 | A5:2 E5:2 | D5:4 | D5:4 | A5:4 | B5:2 G5:2 | E5:4 | G5:2 E5:2 | C6:4 | B5:2 E5:2 | D#5:4 | E5:4 | F#5:4 | B5:4 | G5:4 | G5:4 | A5:4 | B5:4 | D6:4 | C6:2 A5:2 | B5:2 F#5:2 | G5:4 | A5:4 | G5:4 | F#5:4 | E5:4 | E5:4', 60); tb = s.part(BRASS, full=True, pan=60, vol=58, rev=80); s.pads(tb, 16, 32, 48, 67, 3, 52); return s
def troll():
    s = Piece('troll', 104, 4, 'Cm Cm G G Cm Fm G Cm Ab Eb Fm G Ab Eb G7 G7 Cm Cm G G Fm Cm G Cm'); tu = s.part(TUBA, pan=60, vol=86); s.bass(tu, 0, 24, ((0, .7), (2, .7, 5)), 31, 74); pz = s.part(PIZZ, pan=74, vol=88); s.stab(pz, 0, 24, [1, 3], 55, 75, 3, 58, .3); bs = s.part(BSN, pan=48, vol=92); m1 = 'C3:.5 G3:.5 Eb4 G4:.5 C4:1.5 | - G3:.5 C4:.5 Eb4 D4 | B3:.5 D4:.5 G4 D4:.5 B3:1.5 | - G3:.5 A3:.5 B3 G3 | C3:.5 G3:.5 Eb4 G4:.5 C4:1.5 | F4 Ab4:.5 G4:.5 F4 C4 | D4:.5 Eb4:.5 D4 B3 G3 | C4:2 -:2'; s.mel(bs, 0, m1, 80, 0, .7); cl = s.part(CLAR, pan=82, vol=82); s.mel(cl, 8, 'C5:1.5 Eb5:.5 Ab5:2 | G5:1.5 Bb4:.5 Eb5:2 | F5 Ab5 G5 F5 | D5:3 - | C5:1.5 Eb5:.5 Ab5:2 | G5:1.5 Bb5:.5 G5 Eb5 | F5 D5 B4 G4 | B4:2 -:2', 74); s.mel(bs, 16, m1.split(' | ')[0] + ' | ' + ' | '.join(m1.split(' | ')[1:4]) + ' | F3:.5 C4:.5 Ab4 F4:.5 C4:1.5 | Eb4 G4 Eb4 C4 | D4:.5 Eb4:.5 D4 B3 G3 | C4:2 -:2', 82, 0, .7)
    d = s.part('DR', full=True, vol=70); s.drum(d, 0, 24, [(0, 36, 50), (1, 75, 46), (2, 36, 44), (3, 75, 46), (3.5, 75, 34)]); mr = s.part(MAR, full=True, pan=40, vol=80); s.arp(mr, 0, 24, [0, 2, 3, 2, 4, 2, 3, 2], .5, 60, 84, 52, .4); vc = s.part(VC, full=True, pan=56, vol=72); s.pads(vc, 0, 24, 43, 62, 2, 50); xy = s.part(CEL, full=True, pan=90, vol=64); s.mel(xy, 8, 'C6:1.5 Eb6:.5 Ab6:2 | G6:1.5 Bb5:.5 Eb6:2 | F6 Ab6 G6 F6 | D6:3 - ', 50, 0, .5); return s
def cave():
    s = Piece('cave', 76, 3, 'Dm Dm Bb F Gm Dm A7 A7 Bb F/A Gm Dm Bb C F F Dm Am Bb F Gm Dm Asus A7 Bb C Am Dm Gm A7 Dm Dm'); h = s.part(HARP, pan=42, vol=90, rev=100); s.arp(h, 0, 32, [0, 2, 4, 5, 4, 2], .5, 45, 82, 52, 2.2); vc = s.part(VC, pan=66, vol=92, rev=90); s.mel(vc, 0, 'D3:2 A3 | F4:2 A4 | D4:3 | C4 Bb3 A3 | Bb3:2 D4 | A3:2 F3 | E3:3 | A3:3', 76); cl = s.part(CLAR, pan=52, vol=76, rev=90); s.mel(cl, 8, 'D4:2 F4 | A4:2 C5 | Bb4:2 G4 | A4:3 | D5:2 C5 | E5:2 C5 | F5:3 | C5:3', 68); s.mel(vc, 16, 'D3:2 A3 | C4:2 E4 | D4:2 F4 | A4:3 | G4 F4 D4 | F4:2 D4 | E4:3 | C#4:3', 78); s.mel(cl, 24, 'F5:2 D5 | E5:2 G5 | E5:2 C5 | D5:3 | Bb4 D5 G5 | E5:2 C#5 | D5:3 | D5:2 -', 70); pd = s.part(SLOW, vol=60, rev=100); s.pads(pd, 0, 32, 48, 69, 3, 46); cb = s.part(CB, vol=72); s.bass(cb, 0, 32, lo=29, v=50)
    c = s.part(CEL, full=True, pan=88, vol=74, rev=110); s.arp(c, 0, 32, [None, 5, 4, None, 3, 5], .5, 69, 96, 44, 1.6); o = s.part(OOH, full=True, vol=62, rev=110); s.pads(o, 0, 32, 53, 74, 3, 44); v = s.part(STR, full=True, pan=48, vol=62, rev=90); s.mel(v, 16, 'A4:3 | C5:3 | D5:3 | C5:3 | Bb4:3 | A4:3 | A4:3 | G4:3 | F5:3 | G5:3 | E5:3 | F5:3 | D5:3 | E5:3 | F5:3 | D5:3', 54); return s
def flight():
    T = lambda c, n: ' '.join((lambda q: (chr(0) + q).replace(chr(0), ''))(tr(x, n)) for x in c.split())
    ch = ' '.join(['D D/F# G A', T(CA1, 7), T(CA2, 7), T(CB1, 7), T(CA2, 7), 'Bb Bb C C D D/F# G A', 'Gm Bb F C Gm Bb A A7', T(CA1, 9), T(CB1, 9), T(CA2, 9), 'F G A A']); s = Piece('flight', 172, 3, ch); n = s.bars; hp = s.part(HARP, pan=36, vol=82, rev=80); s.arp(hp, 0, n, [0, 1, 2, 3, 4, 5], .5, 50, 86, 56, 1.2); st = s.part(STR, pan=64, vol=84, rev=80); s.pads(st, 0, n, 50, 74, 4, 60); cb = s.part(CB, vol=88); s.bass(cb, 0, n, ((0, 2), (2, 1, 5)), 28, 72); hn = s.part(HORN, pan=46, vol=100, rev=90); vn = s.part(STR, pan=40, vol=88, rev=80); fl = s.part(FLUTE, pan=84, vol=84, rev=80)
    s.mel(hn, 4, tm(A1, -17), 100); s.mel(vn, 12, tm(A2, -5), 84); s.mel(hn, 12, tm(A2, -17), 78); s.mel(hn, 20, tm(B1, -17), 94); s.mel(fl, 20, 'F#5 A5 B5 | C#6:3 | B5 A5 G5 | F#5:3 | G5 B5 D6 | E6:2 D6 | E6:3 | C#6:3', 70); s.mel(vn, 28, tm(A2, -5), 90); s.mel(fl, 28, tm(A2, 7), 60); s.mel(hn, 36, 'Bb3:3 | D4:3 | E4:3 | G4:3 | F#4:3 | A4:3 | B4:3 | C#5:3', 90); s.mel(fl, 44, 'D5:2 G5 | F5:2 D5 | C5:2 F5 | E5:3 | D5:2 G5 | Bb5:2 A5 | A5:3 | C#5:3', 74); s.mel(hn, 52, tm(A1, -15), 104); s.mel(vn, 52, tm(A1, -3), 90); s.mel(vn, 60, tm(B1, -3), 90); s.mel(hn, 60, tm(B1, -15), 92); s.mel(hn, 68, tm(A2, -15), 104); s.mel(vn, 68, tm(A2, -3), 96); s.mel(hn, 76, 'A3:3 | B3:3 | C#4:3 | E4:3', 90)
    tp = s.part(TIMP, full=True, vol=94, rev=80); s.bass(tp, 0, n, ((0, 1), (2, .5), (2.5, .5)), 38, 70); d = s.part('DR', full=True, vol=78, rev=80); s.drum(d, 4, n, [(0, 49, 66)], 8); s.drum(d, 0, n, [(0, 54, 40), (1, 54, 26), (2, 54, 32)]); br = s.part(BRASS, full=True, pan=62, vol=76, rev=80); s.pads(br, 0, n, 50, 70, 3, 62); tr_ = s.part(TPT, full=True, pan=56, vol=72, rev=90); s.mel(tr_, 28, tm(A2, -5), 78); s.mel(tr_, 52, tm(A1, -3), 80); s.mel(tr_, 68, tm(A2, -3), 84); co = s.part(CHOIR, full=True, vol=80, rev=110); s.pads(co, 36, n, 57, 79, 4, 62); run = s.part(STR, full=True, pan=30, vol=70, rev=70); s.arp(run, 0, n, [0, 1, 2, 3, 4, 5], .5, 62, 91, 56, .45); return s
def shore():
    s = Piece('shore', 72, 3, ' '.join(['Gadd D/F# Em C Gadd D/F# C Dsus', CA1, CB1, CA2])); h = s.part(HARP, pan=40, vol=90, rev=100); s.arp(h, 0, 32, [0, 2, 3, 5, 4, 2], .5, 47, 86, 52, 2.6); ch = s.part(CHOIR, vol=80, rev=120); s.pads(ch, 0, 32, 55, 76, 4, 48); st = s.part(SLOW, vol=66, rev=100); s.pads(st, 0, 32, 48, 69, 3, 48); cb = s.part(CB, vol=74); s.bass(cb, 0, 32, lo=31, v=52); v = s.part(VLN, pan=58, vol=80, rev=100); s.mel(v, 8, A1, 72); f = s.part(FLUTE, pan=80, vol=78, rev=100); s.mel(f, 16, B1, 66); s.mel(v, 24, A2, 76); s.mel(f, 0, '-:3 | -:3 | B5:3 | G5:3 | -:3 | D5 F#5 A5 | G5:3 | A5:3', 58)
    c = s.part(CEL, full=True, pan=88, vol=74, rev=120); s.arp(c, 0, 32, [None, 4, None, 5, None, 3], .5, 72, 98, 46, 2); hn = s.part(HORN, full=True, pan=50, vol=74, rev=110); s.mel(hn, 8, 'D4:3 | D4:3 | E4:3 | C4:3 | C4:3 | A3:3 | G3:3 | A3:3 | B3:3 | D4:3 | E4:3 | D4:3 | C4:3 | E4:3 | D4:3 | F#4:3 | G4:3 | G4:3 | E4:3 | D4:3 | E4:3 | D4:2 C4 | B3:3 | C4:2 B3', 58); vl = s.part(STR, full=True, pan=44, vol=72, rev=100); s.mel(vl, 24, A2, 62); return s
def lake():
    s = Piece('lake', 66, 3, ' '.join(['Gadd Em7 CM7 D', 'Gadd D/F# Em7 CM7', 'G G/B Cadd Em Am7 D C D', 'G Em C G/B Am7 D7 G Gsus', 'Eb Bb Cm Gm Ab Eb/G Am7 D7', 'CM7 D Bm Em Am7 Dsus Gadd Gadd'])); n = s.bars; h = s.part(HARP, pan=38, vol=88, rev=120); s.arp(h, 0, n, [0, 1, 2, 4, 3, 5], .5, 47, 84, 48, 3); vb = s.part(VIB, pan=86, vol=70, rev=120); s.arp(vb, 0, n, [None, 5, None, None, 3, None], .5, 64, 90, 38, 3); ch = s.part(OOH, vol=74, rev=125); s.pads(ch, 0, n, 53, 74, 4, 44); st = s.part(SLOW, vol=60, rev=110); s.pads(st, 0, n, 46, 67, 3, 44); cb = s.part(CB, vol=72); s.bass(cb, 0, n, lo=28, v=48)
    f = s.part(FLUTE, pan=74, vol=80, rev=120); cl = s.part(CLAR, pan=52, vol=76, rev=110); s.mel(f, 4, 'B4:3 | A4:3 | G4:2 B4 | E5:3', 56); s.mel(cl, 8, A1, 68); s.mel(f, 16, A2, 68); s.mel(cl, 24, 'G4:2 Bb4 | D5:3 | Eb5:2 C5 | D5:3 | C5:2 Eb5 | Bb4:3 | C5:2 A4 | F#4:3', 66); s.mel(f, 32, 'E5:2 G5 | F#5:2 D5 | D5:2 F#5 | G5:3 | E5 D5 C5 | D5:3 | G5:3 | G5:2 -', 68)
    c = s.part(CEL, full=True, pan=92, vol=72, rev=125); s.arp(c, 0, n, [5, None, 3, 4, None, 2], .5, 72, 98, 42, 2); vc = s.part(VC, full=True, pan=60, vol=84, rev=110); s.mel(vc, 8, 'D3:3 | D3:3 | G3:3 | G3:3 | E3:3 | F#3:3 | G3:3 | A3:3 | B3:3 | G3:3 | E3:3 | D3:3 | E3:3 | F#3:3 | G3:3 | G3:3 | G3:3 | F3:3 | Eb3:3 | D3:3 | C3:3 | Bb2:3 | A2:3 | D3:3 | E3:3 | F#3:3 | F#3:3 | G3:3 | A3:3 | A3:3 | B3:3 | B3:3', 62); v = s.part(STR, full=True, pan=42, vol=68, rev=115); s.mel(v, 16, A2, 54); s.mel(v, 32, 'G4:3 | A4:3 | F#4:3 | B4:3 | C5:3 | A4:3 | B4:3 | B4:2 -', 54); return s
def crossing():
    s = Piece('crossing', 112, 3, ' '.join(['G G Cadd D', CA1, CA2, CB1, 'Em Em Bm Bm C C D D', 'Gm Eb Bb F Gm Cm D D7', CA1, CA2])); n = s.bars; g = s.part(GTR, pan=40, vol=86, rev=70); s.arp(g, 0, n, [0, 3, 4, 2, 3, 5], .5, 47, 79, 58, 1.4); ac = s.part(ACC, pan=74, vol=58, rev=70); s.pads(ac, 4, n, 53, 72, 3, 44); cb = s.part(CB, vol=88); s.bass(cb, 0, n, ((0, 2), (2, .9, 5)), 31, 68); vc = s.part(VC, pan=62, vol=88, rev=90); f = s.part(REC, pan=80, vol=80, rev=80); fd = s.part(FID, pan=48, vol=80, rev=80)
    s.mel(vc, 4, A1, 80, -1); s.mel(fd, 12, A2, 76); s.mel(vc, 12, 'B2:3 | G3:3 | E3:3 | D3:3 | C3:3 | F#3:3 | G3:3 | G3:3', 60); s.mel(f, 20, B1, 74); s.mel(fd, 28, 'E5:1.5 D5:.5 B4 | G4:2 B4 | D5:1.5 B4:.5 F#4 | B4:3 | E5:1.5 G5:.5 E5 | C5:2 E5 | F#5:1.5 E5:.5 D5 | A4:3', 78); s.mel(vc, 36, 'G3:2 Bb3 | G3:2 Eb3 | D3:2 F3 | F3:3 | Bb3:2 G3 | Eb3:2 C3 | D3:3 | F#3:3', 88); s.mel(fd, 36, 'D5:3 | Eb5:3 | D5:3 | C5:3 | Bb4:3 | C5:3 | D5:3 | D5 C5 A4', 70); s.mel(fd, 44, A1, 82); s.mel(f, 52, A2, 80); s.mel(fd, 52, 'B4:3 | B4:3 | C5:3 | D5:3 | E5:3 | C5:3 | B4:3 | D5:2 -', 62)
    d = s.part('DR', full=True, vol=82, rev=70); s.drum(d, 0, n, [(0, 41, 66), (1, 54, 40), (2, 54, 48), (2.5, 54, 30)]); t = s.part(TAIKO, full=True, vol=84, rev=90); s.bass(t, 0, n, ((0, 1),), 40, 72); s.bass(t, 36, 44, ((0, .5), (1.5, .5), (2, .5)), 40, 84); hn = s.part(HORN, full=True, pan=54, vol=88, rev=100); s.mel(hn, 20, 'G3:3 | F#3:3 | G3:3 | B3:3 | C4:3 | E4:3 | D4:3 | F#4:3', 74); s.mel(hn, 36, 'Bb3:3 | Bb3:3 | Bb3:3 | A3:3 | D4:3 | Eb4:3 | D4:3 | F#4:3', 86); s.mel(hn, 44, A1, 80, -1); s.mel(hn, 52, A2, 80, -1); st = s.part(STR, full=True, pan=36, vol=80, rev=90); s.pads(st, 12, n, 52, 76, 4, 56); return s
def race():
    s = Piece('race', 160, 4, 'G G C D G Em Am D G G C D G D C G Em Em Bm Bm C G Am D Em Em Bm Bm C D G G'); ac = s.part(ACC, pan=44, vol=66); s.stab(ac, 0, 32, [1, 3], 55, 74, 3, 58, .4); pz = s.part(PIZZ, pan=66, vol=92); s.bass(pz, 0, 32, ((0, .8), (2, .8, 5)), 40, 78); g = s.part(GTR, pan=80, vol=80); s.arp(g, 0, 32, [0, 2, 3, 2, 4, 2, 3, 2], .5, 52, 80, 56, .6); f = s.part(FID, pan=54, vol=92, rev=50)
    a = 'G4:.5 A4:.5 B4:.5 D5:.5 B5 D5:.5 B4:.5 | G5 F#5:.5 E5:.5 D5 B4 | C5:.5 D5:.5 E5:.5 G5:.5 E5 C5 | A5:.5 G5:.5 F#5:.5 E5:.5 D5 A4 | '; s.mel(f, 0, a + 'G4:.5 A4:.5 B4:.5 D5:.5 B5 D5:.5 B4:.5 | G5 F#5:.5 E5:.5 B4 G4 | A4:.5 B4:.5 C5:.5 E5:.5 A5 G5 | F#5:.5 E5:.5 D5:.5 C5:.5 A4 F#4', 82, 0, .85); s.mel(f, 8, a + 'B5 G5:.5 D5:.5 B4 D5 | A5 F#5:.5 D5:.5 A4 D5 | G5:.5 E5:.5 C5:.5 E5:.5 D5 F#5 | G5:2 -:2', 84, 0, .85); s.mel(f, 16, 'E5 G5:.5 B5:.5 B5 G5 | E5:.5 F#5:.5 G5:.5 E5:.5 B4 E5 | D5 F#5:.5 B5:.5 B5 F#5 | D5:.5 E5:.5 F#5:.5 D5:.5 B4 D5 | C5 E5:.5 G5:.5 C6 G5 | B5 G5:.5 D5:.5 B4 D5 | C5:.5 D5:.5 E5:.5 G5:.5 A5 E5 | F#5 A5 D5 -', 84, 0, .85); s.mel(f, 24, 'E5 G5:.5 B5:.5 E6 B5 | G5:.5 F#5:.5 E5:.5 G5:.5 B5 E5 | D5 F#5:.5 B5:.5 D6 B5 | F#5:.5 E5:.5 D5:.5 F#5:.5 B5 D5 | E5:.5 F#5:.5 G5:.5 E5:.5 C6 G5 | A5:.5 B5:.5 A5:.5 F#5:.5 D5 F#5 | G5 D5:.5 B4:.5 G4 B4 | G4:2 -:2', 86, 0, .85)
    d = s.part('DR', full=True, vol=84); s.drum(d, 0, 32, [(0, 36, 70), (1, 54, 62), (1.5, 54, 36), (2, 36, 62), (2.5, 36, 40), (3, 54, 64), (3.5, 54, 40)]); s.drum(d, 0, 32, [(0, 49, 44)], 8); st = s.part(STR, full=True, pan=50, vol=74); s.stab(st, 0, 32, [0, .75, 1.5, 2.5, 3], 55, 76, 3, 62, .3); w = s.part(REC, full=True, pan=84, vol=76); s.mel(w, 8, a + 'B5 G5:.5 D5:.5 B4 D5 | A5 F#5:.5 D5:.5 A4 D5 | G5:.5 E5:.5 C5:.5 E5:.5 D5 F#5 | G5:2 -:2', 66, 0, .8); return s
def forest():
    ch = 'Em7 A Em7 A G D/F# Em7 A Em7 A G Bm C G/B A A C D Bm Em7 C G/B A A Em7 A Em7 A G D/F# C A'; s = Piece('forest', 104, 4, ch); n = s.bars; m = s.part(MAR, pan=40, vol=90, rev=70); s.arp(m, 0, n, [0, 2, 4, 2, 3, 2, 4, 1], .5, 52, 81, 54, .5); pz = s.part(PIZZ, pan=72, vol=92, rev=60); s.bass(pz, 0, n, ((0, 1), (1.5, .5, 5), (2, 1), (3, .8, 5)), 40, 66); pd = s.part(SLOW, vol=52, rev=95); s.pads(pd, 0, n, 50, 71, 3, 44)
    r = s.part(REC, pan=80, vol=82, rev=90); s.mel(r, 0, 'E5:1.5 G5:.5 B5 A5 | A5:.5 G5:.5 E5 C#5:2 | E5:1.5 G5:.5 B5 D6 | C#6:.5 B5:.5 A5:3 | B5:1.5 A5:.5 G5 D5 | F#5:1.5 E5:.5 D5 A4 | B4:.5 D5:.5 E5 G5:.5 E5:.5 D5 | E5:3 -', 78, 0, .9); b = s.part(BSN, pan=54, vol=88, rev=80); s.mel(b, 8, 'E3:1.5 G3:.5 B3 A3 | A3:.5 G3:.5 E3 C#3:2 | D3:1.5 G3:.5 B3 D4 | D4:.5 C#4:.5 B3 F#3:2 | C4:1.5 B3:.5 G3 E3 | D3:1.5 E3:.5 G3 B3 | A3:.5 B3:.5 C#4 E4:.5 C#4:.5 B3 | A3:3 -', 80, 0, .85)
    c = s.part(CLAR, pan=62, vol=78, rev=90); s.mel(c, 16, 'E5:2 G5:2 | F#5:1.5 E5:.5 D5:2 | D5:2 F#5:2 | E5:3 - | E5:2 G5 C6 | B5:1.5 A5:.5 G5:2 | A5 E5 C#5 E5 | A4:3 -', 72); s.mel(r, 24, 'E5:1.5 G5:.5 B5 A5 | A5:.5 G5:.5 E5 C#5:2 | E5:1.5 G5:.5 B5 D6 | C#6:.5 B5:.5 A5:3 | B5:1.5 A5:.5 G5 D5 | F#5:1.5 E5:.5 D5 A4 | C5 E5 G5:.5 A5:.5 G5 | E5:3 -', 80, 0, .9); s.mel(c, 24, 'B4:2 E5:2 | C#5:4 | B4:2 G4:2 | A4:4 | D5:2 B4:2 | A4:4 | G4:2 C5:2 | C#5:3 -', 58)
    d = s.part('DR', full=True, vol=70, rev=60); s.drum(d, 0, n, [(0, 41, 44), (1, 77, 34), (1.5, 76, 26), (2.5, 77, 30), (3, 76, 34), (3.5, 70, 24), (.5, 70, 22), (2, 70, 24)]); w = s.part(CEL, full=True, pan=90, vol=62, rev=100); s.arp(w, 0, n, [None, None, 5, None, None, 4, None, 5], .5, 72, 96, 42, 1.2); v = s.part(STR, full=True, pan=46, vol=66, rev=90); s.mel(v, 8, 'B4:4 | A4:4 | B4:4 | D5:4 | E5:4 | D5:4 | C#5:4 | E5:4 | G5:4 | F#5:4 | F#5:4 | G5:4 | E5:4 | D5:4 | C#5:4 | C#5:4', 56); s.pads(v, 24, n, 55, 76, 3, 50); o = s.part(OOH, full=True, vol=54, rev=110); s.pads(o, 16, n, 57, 76, 3, 42); return s
def woods_night():
    s = Piece('woods_night', 72, 3, 'Am Am F E Am Dm E E Am C F E Dm Am E Am'); n = s.bars; vc = s.part(VC, pan=60, vol=80, rev=95); s.bass(vc, 0, n, ((0, 1), (1.5, .4), (2, .6)), 33, 58); pz = s.part(PIZZ, pan=40, vol=80, rev=80); s.stab(pz, 0, n, [1, 2.5], 57, 76, 2, 44, .3); c = s.part(CEL, pan=86, vol=70, rev=110); s.arp(c, 0, n, [None, None, 5, None, 4, None], .5, 69, 93, 40, 1.6); b = s.part(BSN, pan=52, vol=84, rev=90); s.mel(b, 0, '-:3 | A2:.5 C3:.5 E3 D3 | C3:1.5 A2:.5 F2 | G#2:2 - | -:3 | D3:.5 F3:.5 A3 G3 | E3:1.5 D3:.5 B2 | E3:2 -', 72, 0, .75); cl = s.part(CLAR, pan=70, vol=72, rev=95); s.mel(cl, 8, 'E4:2 A4 | G4:2 E4 | F4:2 A4 | G#4:3 | A4:2 F4 | E4:2 C4 | D4 B3 G#3 | A3:3', 62)
    t = s.part(TREM, full=True, vol=62, rev=95); s.pads(t, 0, n, 52, 72, 3, 46); d = s.part(TAIKO, full=True, vol=76, rev=90); s.drum(d, 0, n, [(0, 41, 56), (.5, 41, 36)]); h = s.part(HORN, full=True, pan=48, vol=70, rev=100); s.mel(h, 8, 'A3:3 | G3:3 | A3:3 | B3:3 | A3:3 | A3:3 | B3:3 | A3:3', 56); return s
def chase():
    ch = 'Em Em C B Em Em C B Em G Am B Em G C B C D Bm Em Am D G B Em Em C B C D Em Em'; s = Piece('chase', 168, 4, ch); n = s.bars; lo = s.part(PIZZ, pan=60, vol=98, rev=50); s.bass(lo, 0, n, ((0, .5), (1, .5, 5), (2, .5, 8), (3, .5, 5)), 40, 78); vl = s.part(STR, pan=44, vol=74, rev=60); s.stab(vl, 0, n, [.5, 1.5, 2.5, 3.5], 55, 74, 3, 52, .28); b = s.part(BSN, pan=52, vol=96, rev=60); s.mel(b, 0, 'E3:.5 F#3:.5 G3 E3 B2 | E3:.5 G3:.5 B3 G3 E3 | C3:.5 E3:.5 G3 E3 C3 | B2:.5 D#3:.5 F#3 B2:2 | E3:.5 F#3:.5 G3 E3 B2 | E3:.5 G3:.5 B3 G3 E3 | C3:.5 E3:.5 G3 A3 G3 | F#3:.5 D#3:.5 B2 B2:2', 86, 0, .65)
    f = s.part(FID, pan=74, vol=88, rev=60); k = 'E5:.5 F#5:.5 G5:.5 A5:.5 B5 G5 | D5:.5 G5:.5 B5:.5 G5:.5 D5 B4 | C5:.5 E5:.5 A5:.5 E5:.5 C5 A4 | D#5:.5 F#5:.5 B5 F#5 D#5'; s.mel(f, 8, k + ' | E5:.5 F#5:.5 G5:.5 A5:.5 B5 E6 | D6:.5 B5:.5 G5:.5 B5:.5 D6 B5 | C6:.5 B5:.5 A5:.5 G5:.5 E5 G5 | F#5 B4 D#5 F#5', 82, 0, .8); c = s.part(CLAR, pan=36, vol=86, rev=60); s.mel(c, 16, 'E5:2 G5 E5 | F#5:2 A5:2 | F#5:2 D5:2 | G5:1.5 F#5:.5 E5:2 | C5:2 E5 A5 | A5:1.5 G5:.5 F#5:2 | G5 D5 B4 D5 | D#5:2 F#5:2', 78, 0, .85); s.mel(f, 24, 'E5:.5 F#5:.5 G5:.5 A5:.5 B5 G5 | E5:.5 F#5:.5 G5:.5 B5:.5 E6 B5 | C6:.5 B5:.5 G5:.5 E5:.5 C5 E5 | D#5:.5 F#5:.5 B5 F#5 D#5 | E5 G5 C6 G5 | F#5 A5 D6 A5 | B5:.5 G5:.5 E5 B4 G4 | E5:2 -:2', 86, 0, .8)
    d = s.part('DR', full=True, vol=88, rev=50); s.drum(d, 0, n, [(0, 36, 70), (.5, 54, 32), (1, 38, 40), (1.5, 54, 40), (2, 36, 62), (2.5, 54, 32), (3, 38, 46), (3.5, 54, 44)]); s.drum(d, 0, n, [(0, 49, 46)], 8); t = s.part(TAIKO, full=True, vol=86, rev=70); s.drum(t, 0, n, [(0, 41, 72), (1.5, 41, 50), (3, 41, 58)]); h = s.part(HORN, full=True, pan=50, vol=84, rev=80); s.mel(h, 8, 'E4:4 | D4:4 | C4:4 | B3:4 | B3:4 | D4:4 | E4:4 | D#4:4 | E4:4 | F#4:4 | F#4:4 | G4:4 | E4:4 | F#4:4 | G4:4 | F#4:4 | G4:4 | B4:4 | G4:4 | F#4:4 | E4:4 | F#4:4 | G4:4 | E4:2 -:2', 76); x = s.part(CEL, full=True, pan=88, vol=70, rev=70); s.mel(x, 8, k, 56, 1, .5); s.mel(x, 24, k, 56, 1, .5); return s
def deepwood():
    s = Piece('deepwood', 92, 4, 'Dm Dm Gm A Dm Bb Gm A Dm C Bb A Gm Dm A Dm F C Gm Dm Bb F Gm A'); n = s.bars; tu = s.part(BSN, pan=48, vol=92, rev=80); a = 'D3 F3:.5 E3:.5 D3 A2 | D3:.5 E3:.5 F3 A3:2 | Bb3 A3:.5 G3:.5 F3 D3 | E3:.5 D3:.5 C#3 A2:2'; s.mel(tu, 0, a + ' | D3 F3:.5 E3:.5 D3 A2 | Bb2:.5 D3:.5 F3 D3:2 | G3:.5 A3:.5 Bb3 G3 E3 | A3:.5 G3:.5 E3 C#3:2', 80, 0, .7); pz = s.part(PIZZ, pan=74, vol=86, rev=70); s.bass(pz, 8, n, ((0, .8), (2, .8, 5)), 38, 66); s.stab(pz, 0, n, [1, 3], 57, 74, 3, 46, .3); cl = s.part(CLAR, pan=66, vol=78, rev=95); s.mel(cl, 8, 'F4:1.5 A4:.5 D5:2 | E5:1.5 D5:.5 C5:2 | D5 Bb4 F4 D5 | C#5:3 - | Bb4:1.5 A4:.5 G4:2 | A4:1.5 F4:.5 D4:2 | E4 G4 C#5 E5 | D5:3 -', 70); ob = s.part(OBOE, pan=56, vol=72, rev=100); s.mel(ob, 16, 'A4:2 C5:2 | G4:2 E5:2 | D5:1.5 C5:.5 Bb4:2 | A4:4 | D5:2 F5:2 | C5:2 A4:2 | Bb4:1.5 A4:.5 G4:2 | A4 C#5 E5 -', 68); pd = s.part(SLOW, vol=54, rev=105); s.pads(pd, 0, n, 48, 69, 3, 44); c = s.part(CEL, pan=90, vol=66, rev=115); s.arp(c, 0, n, [None, None, None, 5, None, None, 4, None], .5, 74, 98, 40, 1.8)
    m = s.part(MAR, full=True, pan=38, vol=76, rev=80); s.arp(m, 0, n, [0, None, 2, 3, None, 2, 4, None], .5, 50, 77, 48, .5); d = s.part('DR', full=True, vol=62, rev=70); s.drum(d, 0, n, [(0, 41, 40), (1.5, 77, 30), (2, 76, 34), (3.5, 77, 28), (1, 70, 22), (3, 70, 24)]); o = s.part(OOH, full=True, vol=60, rev=120); s.pads(o, 8, n, 55, 74, 3, 44); v = s.part(STR, full=True, pan=44, vol=62, rev=100); s.mel(v, 16, 'F5:4 | E5:4 | D5:4 | F5:4 | F5:4 | F5:4 | D5:4 | E5:4', 54); return s
def hush():
    s = Piece('hush', 58, 3, ' '.join([CA1, CA2, 'Cadd G/B Am7 G Cadd D Gadd Gadd'])); n = s.bars; h = s.part(HARP, pan=40, vol=80, rev=110); s.arp(h, 0, n, [0, 2, 4, 3, 5, 3], .5, 48, 81, 42, 3); c = s.part(CEL, pan=78, vol=78, rev=120); s.mel(c, 0, A1, 56, 0); s.mel(c, 8, A2, 58, 0); pd = s.part(SLOW, vol=58, rev=110); s.pads(pd, 0, n, 48, 69, 3, 42); cb = s.part(CB, vol=66); s.bass(cb, 0, n, lo=31, v=42); f = s.part(CLAR, pan=56, vol=70, rev=115); s.mel(f, 16, 'E5:2 D5 | B4:2 D5 | C5:2 A4 | B4:3 | E4:2 G4 | F#4:2 A4 | G4:3 | G4:2 -', 56)
    o = s.part(OOH, full=True, vol=72, rev=125); s.pads(o, 0, n, 53, 74, 4, 44); vc = s.part(VC, full=True, pan=62, vol=78, rev=110); s.mel(vc, 0, 'B3:3 | D4:3 | C4:3 | E4:3 | E4:3 | D4:3 | C4:3 | A3:3 | B3:3 | G3:3 | C4:3 | D4:3 | E4:3 | C4:3 | B3:3 | B3:3 | C4:3 | D4:3 | C4:3 | B3:3 | G3:3 | A3:3 | B3:3 | B3:3', 52); v = s.part(VIB, full=True, pan=90, vol=60, rev=120); s.arp(v, 0, n, [None, 5, None, None, 4, None], .5, 71, 95, 36, 3); return s
NM = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']
def tr(c, n):
    a = c.split('/'); out = []
    for i, x in enumerate(a): k = 2 if len(x) > 1 and x[1] in '#b' else 1; out.append(NM[(pitch(x[:k] + '0') + n) % 12] + x[k:])
    return '/'.join(out)
def tm(m, n): return ' '.join(x if x == '|' or x[0] == '-' else (lambda a: f'{NM[(pitch(a[0]) + n) % 12]}{(pitch(a[0]) + n) // 12 - 1}' + (':' + a[1] if len(a) > 1 else ''))(x.split(':')) for x in m.split())
ALL = dict(title=title, village=village, dusk=dusk, mountains=mountains, troll=troll, cave=cave, flight=flight, shore=shore, lake=lake, crossing=crossing, race=race, forest=forest, woods_night=woods_night, chase=chase, deepwood=deepwood, hush=hush)
def clashes():
    """Strong-beat melody notes a semitone from the harmony: the ones that sound like mistakes."""
    for n, f in ALL.items():
        s = f(); out = []
        for P in s.parts:
            if P.prog == 'DR' or len(P.n) > 3 * s.bars * s.beats: continue
            for t, d, k, v in P.n:
                b = int(t // s.beats); r = chord(s.ch[b]); pc = k % 12
                if t % s.beats in (0, 2 if s.beats == 4 else 0) and d > .8 and pc not in r[1] and pc != r[2] and any((pc - x) % 12 in (1, 11) for x in r[1]): out.append(f'bar {b} {s.ch[b]} {NM[pc]}')
        print(n, sorted(set(out)))

if __name__ == '__main__' and sys.argv[1:] == ['check']: clashes()
elif __name__ == '__main__':
    for n in sys.argv[1:] or ALL:
        s = ALL[n](); s.lift = dict(flight=3, race=3, chase=3, crossing=2, troll=2, mountains=2).get(n, 0); s.render(); print(n, round(s.len, 2))
    json.dump({n: round(f().len, 5) for n, f in ALL.items()}, open(OUT + '/loops.json', 'w'))
