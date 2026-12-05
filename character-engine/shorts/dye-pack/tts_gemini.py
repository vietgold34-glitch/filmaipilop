"""Lồng tiếng lines.txt bằng Gemini TTS (miễn phí với key AI Studio). Key lấy từ biến môi trường GEMINI_API_KEY, không ghi ra file.
python3 tts_gemini.py [voice=Puck] [out_dir=voices-gemini]"""
import json, sys, os, time, base64, wave, urllib.request, urllib.error
key = os.environ['GEMINI_API_KEY']
voice = sys.argv[1] if len(sys.argv) > 1 else 'Puck'
out = sys.argv[2] if len(sys.argv) > 2 else 'voices-gemini'
STYLE = 'Read this as a warm, energetic American storyteller narrating a funny animated YouTube Short. Brisk pace, playful, punchy emphasis'
os.makedirs(out, exist_ok=True)
for i, text in enumerate(open('lines.txt').read().strip().split('\n')):
    p = f'{out}/l{i:02d}.wav'
    if os.path.exists(p): continue
    body = {'contents': [{'parts': [{'text': f'{STYLE}: {text}'}]}],
            'generationConfig': {'responseModalities': ['AUDIO'], 'speechConfig': {'voiceConfig': {'prebuiltVoiceConfig': {'voiceName': voice}}}}}
    for attempt in range(8):
        req = urllib.request.Request('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent',
                                     data=json.dumps(body).encode(), headers={'Content-Type': 'application/json', 'x-goog-api-key': key})
        try:
            d = json.load(urllib.request.urlopen(req, timeout=200))
            raw = base64.b64decode(d['candidates'][0]['content']['parts'][0]['inlineData']['data'])
            w = wave.open(p, 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(24000); w.writeframes(raw); w.close()
            print(i, 'ok', round(len(raw) / 48000, 2)); break
        except urllib.error.HTTPError as e:
            print(i, 'ERR', e.code, e.read().decode()[:200]); time.sleep(25 if e.code == 429 else 5)
        except Exception as e:
            print(i, 'ERR', e); time.sleep(5)
