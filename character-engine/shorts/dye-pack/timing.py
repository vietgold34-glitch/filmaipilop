"""Ghép các câu thoại (voices/lNN.wav) thành narration.wav + timing.json (mốc bắt đầu từng câu, ước lượng mốc từng từ)."""
import json, wave, sys, re, numpy as np
VOICE_DIR = sys.argv[1] if len(sys.argv) > 1 else 'voices'
START = 0.35
GAP = {1: .3, 2: .3, 3: .35, 7: .3, 8: .75, 9: .4, 12: .3, 14: .4, 15: .35}
lines = open('lines.txt').read().strip().split('\n')
SR = 24000
out, t, info = [], START, []
def load(p):
    w = wave.open(p); sr = w.getframerate(); a = np.frombuffer(w.readframes(w.getnframes()), '<i2').astype(np.float32) / 32768
    if sr != SR: a = np.interp(np.arange(0, len(a), sr / SR), np.arange(len(a)), a)
    # cắt im lặng đầu/cuối
    nz = np.where(np.abs(a) > 0.01)[0]
    return a[max(0, nz[0] - 240): nz[-1] + 480] if len(nz) else a
buf = np.zeros(int(SR * 120), np.float32)
for i, text in enumerate(lines):
    a = load(f'{VOICE_DIR}/l{i:02d}.wav'); d = len(a) / SR
    s = int(t * SR); buf[s:s + len(a)] += a
    words = text.split(); wts = [len(re.sub(r'[^A-Za-z0-9]', '', w)) + 2.5 + (3 if re.search(r'[,.?!]$', w) else 0) for w in words]
    tot = sum(wts); acc = 0; wl = []
    for w, k in zip(words, wts):
        wl.append({'w': w, 't': round(t + d * acc / tot, 3), 'e': round(t + d * (acc + k) / tot, 3)}); acc += k
    info.append({'i': i, 'text': text, 't': round(t, 3), 'dur': round(d, 3), 'words': wl})
    t += d + GAP.get(i, .22)
total = t + 1.3
buf = buf[:int(total * SR)]
w = wave.open('narration.wav', 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
w.writeframes((np.clip(buf, -1, 1) * 32767).astype('<i2').tobytes()); w.close()
json.dump({'total': round(total, 3), 'lines': info}, open('timing.json', 'w'), indent=1)
print('total', round(total, 2))
