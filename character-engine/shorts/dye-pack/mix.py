"""Trộn lời dẫn (narration.wav) + nhạc nền tự sinh + hiệu ứng âm thanh theo film.json/timing.json → mix.wav"""
import json, wave, numpy as np
SR = 44100
film = json.load(open('film.json')); tm = json.load(open('timing.json')); L = tm['lines']
T = film['duration']; N = int(T * SR); t = np.arange(N) / SR; rng = np.random.default_rng(7)
mus = np.zeros(N); sfx = np.zeros(N)
w = wave.open('narration.wav'); sr = w.getframerate(); v = np.frombuffer(w.readframes(w.getnframes()), '<i2') / 32768
voice = np.zeros(N); vv = np.interp(np.arange(int(len(v) * SR / sr)) * sr / SR, np.arange(len(v)), v)[:N]; voice[:len(vv)] = vv
def W(i, s): return next(x['t'] for x in L[i]['words'] if s.lower() in x['w'].lower())
def add(buf, at, sig, g=1.0):
    i = int(at * SR)
    if i < 0: sig = sig[-i:]; i = 0
    if i >= N: return
    n = min(len(sig), N - i); buf[i:i + n] += g * sig[:n]
def env(n, dec): return np.exp(-np.arange(n) / SR * dec)
def tone(f, du, dec=8, harm=(1, .5, .25)):
    x = np.arange(int(du * SR)) / SR; return sum(a * np.sin(2 * np.pi * f * (k + 1) * x) for k, a in enumerate(harm)) * np.exp(-x * dec)
mid = lambda n: 440 * 2 ** ((n - 69) / 12)
def noise(du, hi=1, dec=10):
    n = rng.standard_normal(int(du * SR))
    if hi < 1: k = max(1, int(1 / hi)); n = np.convolve(n, np.ones(k) / k, 'same')
    return n * env(len(n), dec)
def S(*xs):
    o = np.zeros(max(len(x) for x in xs))
    for x in xs: o[:len(x)] += x
    return o
def whoosh(du=.35, g=.25): n = np.convolve(rng.standard_normal(int(du * SR)), np.ones(30) / 30, 'same'); return g * 3 * n * np.sin(np.pi * np.arange(len(n)) / len(n))
def thud(f=70, du=.35, g=.6): x = np.arange(int(du * SR)) / SR; return g * np.sin(2 * np.pi * f * x * (1 - x)) * np.exp(-x * 12)
def pop(): x = np.arange(int(.12 * SR)) / SR; return .4 * np.sin(2 * np.pi * np.cumsum(900 - 4000 * x) / SR) * np.exp(-x * 25)
def ding(f=1568): return tone(f, .6, 6, (1, .3, .1)) * .35
def caper(a, b, bpm=118, inten=1.0, root=50, tense=False):
    beat = 60 / bpm; k = 0; tt = a
    prog = [[0, 4, 7], [5, 9, 12], [7, 11, 14], [0, 4, 7]] if not tense else [[0, 3, 7], [1, 5, 8], [0, 3, 7], [-1, 3, 6]]
    mel = [12, 16, 19, 16, 14, 17, 21, 17, 19, 23, 26, 23, 24, 19, 16, 12]
    while tt < b:
        ch = prog[(k // 8) % 4]
        add(mus, tt, tone(mid(root - 12 + ch[0]), beat * .9, 5, (1, .3)), .32 * inten)
        if k % 2: add(mus, tt, tone(mid(root - 12 + ch[2]), beat * .6, 7, (1, .3)), .2 * inten)
        n = mel[k % 16] + ch[0] - (1 if tense else 0)
        add(mus, tt, tone(mid(root + n), .25, 18, (1, .15, .05)), .17 * inten)
        if k % 2 == 0: add(mus, tt + beat / 2, tone(mid(root + n + 7), .2, 20, (1, .1)), .09 * inten)
        sh = rng.standard_normal(int(.04 * SR)) * env(int(.04 * SR), 90) * .05 * inten; add(mus, tt, sh); add(mus, tt + beat / 2, sh * .6)
        k += 1; tt += beat
def pad(a, b, notes, g=.05):
    i0, i1 = int(a * SR), int(b * SR); x = t[i0:i1]
    s = sum(np.sin(2 * np.pi * mid(n) * x) + .3 * np.sin(2 * np.pi * mid(n) * 2.003 * x) for n in notes) * g
    s *= np.clip((x - x[0]) / .6, 0, 1) * np.clip((x[-1] - x) / .6, 0, 1); mus[i0:i1] += s
shots = film['shots']; st = lambda i: shots[i]['t']
BANG = W(9, 'bang') - .05
# nhạc: vui nhộn → căng thẳng → im lặng trước tiếng nổ → buồn cười/chiến thắng
caper(0.2, st(4), 118)
caper(st(4), st(9), 118, .9, tense=True)
pad(st(9), BANG, [50, 53, 56], .05)
roll = np.concatenate([rng.standard_normal(int(.03 * SR)) * env(int(.03 * SR), 60) * (.05 + .3 * k / 30) for k in range(30)]); add(mus, BANG - .9, roll)
pad(BANG + 1.2, st(16), [45, 52, 57, 60], .03)
caper(st(16), T - 1.0, 128, 1.0, root=53)
for n in (65, 69, 72, 77): add(mus, T - 1.05, tone(mid(n), 1.1, 3, (1, .4, .2)), .1)
# sfx
add(sfx, 0.0, S(thud(45, .6, 1.0), noise(.5, hi=.05, dec=5) * .8), .8)  # thumbnail boom
for s in shots[1:]:
    if s.get('enter') in ('whip', None): add(sfx, s['t'] - .12, whoosh(.3, .15))
for k in range(int((st(2) - .2) / .5)):  # chuông báo động
    add(sfx, .25 + k * .5, tone(1400, .22, 6, (1, .4)), .07)
for k in range(5): add(sfx, st(1) + .4 + k * .16, thud(170, .06, .25))
for k in range(8): add(sfx, st(2) + .15 + k * .12, noise(.12, hi=.3, dec=14), .25)  # tiền bay sột soạt
add(sfx, W(3, "isn't"), S(thud(60, .5, .7), tone(mid(46), .8, 3, (1, .5))), .6)  # nốt nghi ngờ
add(sfx, W(4, 'dye'), ding(1760))
for k in range(3): add(sfx, st(6) + .2 + k * .12, tone(1046 + k * 262, .15, 20), .08)
add(sfx, st(6) + shots[6]['dur'] - .6, S(pop(), ding(2093)), .8)
add(sfx, W(6, 'slipped') + .5, thud(140, .2, .5)); add(sfx, W(6, 'slipped') + .5, noise(.2, hi=.2, dec=12), .3)
for k in range(10): add(sfx, st(8) + .1 + k * .17, thud(180, .06, .3))
add(sfx, W(7, 'rich'), ding(2349), .8)
# BANG
add(sfx, BANG, S(thud(42, 1.4, 1.4), noise(1.4, hi=.05, dec=3) * 1.3))
add(sfx, BANG + .1, np.convolve(rng.standard_normal(int(2.6 * SR)), np.ones(8) / 8, 'same') * env(int(2.6 * SR), 1.2) * .22)
for k in range(4): add(sfx, st(11) + .8 + k * .3, noise(.18, hi=.2, dec=12) * .35)  # ho sặc
for k, wd in enumerate(['money', 'bag', 'clothes']): add(sfx, W(11, wd), pop(), .9)
add(sfx, st(13) + .35, S(tone(mid(62), .5, 4), tone(mid(61), .5, 4)), .15)  # horror sting
x = np.arange(int(1.2 * SR)) / SR; add(sfx, st(13) + .45, .25 * np.sin(2 * np.pi * np.cumsum(500 - 300 * x) / SR) * np.exp(-x * 2))  # wah
add(sfx, W(13, 'stained'), S(thud(80, .3, .9), noise(.1, dec=30) * .4), .8)
add(sfx, W(13, 'evidence'), ding(1318), .7)
add(sfx, W(14, 'identifying'), ding(1568), .7)
i0, i1 = int((st(18) + .3) * SR), int((T - .2) * SR); x = t[i0:i1]
f = 760 + 220 * np.sign(np.sin(2 * np.pi * 1.2 * x)); sfx[i0:i1] += np.sin(2 * np.pi * np.cumsum(f) / SR) * .04 * np.clip((x - x[0]) * 2, 0, 1) * np.clip((x[-1] - x) * 2, 0, 1)
add(sfx, st(17) + .4, tone(880, .15, 20), .1)  # tách trà
venv = np.convolve(np.abs(voice), np.ones(4410) / 4410, 'same'); duck = 1 - .55 * np.clip(venv / 0.05, 0, 1)
out = mus * duck * .85 + sfx * .8 + voice * 1.15
out = out / np.abs(out).max() * .97
w = wave.open('mix.wav', 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out * 32767).astype(np.int16).tobytes()); w.close()
print('mix ok', T)
