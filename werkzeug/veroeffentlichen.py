#!/usr/bin/env python3
"""Veröffentlicht den Ordner web/. Aufruf: python3 werkzeug/veroeffentlichen.py "Kurze Beschreibung"
1. setzt ?v=… hinter Skripten neu, damit Cloudflare keine alten ausliefert
2. Commit mit den Dateien, 3. Commit mit stand.json, das auf den ersten zeigt. Dann push.
Zurück zu einer alten Version: python3 werkzeug/veroeffentlichen.py --zurueck <Commit mit den Dateien>"""
import sys, os, re, json, hashlib, subprocess, datetime
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
git = lambda *a: subprocess.run(['git', *a], check=True, capture_output=True, text=True).stdout.strip()
ENDUNGEN = set('html js css json txt svg webp jpg jpeg png gif ico mp4 webm mp3 wav ogg m4a woff2 glb wasm csv'.split())
summe = lambda b: hashlib.sha256(b).hexdigest()
if len(sys.argv) > 2 and sys.argv[1] == '--zurueck':
    git('checkout', sys.argv[2], '--', 'web'); text = 'Zurück zu ' + sys.argv[2][:7]
else: text = sys.argv[1] if len(sys.argv) > 1 else 'Aktualisierung'
dateien = {}
for r, _, fs in os.walk('web'):
    for f in sorted(fs):
        p = os.path.join(r, f); n = os.path.relpath(p, 'web')
        if f.rsplit('.', 1)[-1].lower() not in ENDUNGEN or not re.fullmatch(r'(?:[A-Za-z0-9][A-Za-z0-9_-]*/){0,5}[A-Za-z0-9][A-Za-z0-9_.-]*', n): sys.exit('Nicht erlaubt: ' + n)
        if f.endswith('.html'):
            s = open(p, encoding='utf-8').read()
            def v(m):
                z = os.path.join(r, m[2]); return f'{m[1]}{m[2]}?v={summe(open(z, "rb").read())[:8]}"' if os.path.isfile(z) else m[0]
            t = re.sub(r'((?:src|href)=")([\w./-]+\.(?:js|css))\?v=\w+"', v, s)
            if t != s: open(p, 'w', encoding='utf-8').write(t)
        b = open(p, 'rb').read(); dateien[n] = {'sha256': summe(b), 'bytes': len(b)}
git('add', '-A'); 
if git('status', '--porcelain'): git('commit', '-m', text)
version = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d %H:%M') + ' UTC, ' + text[:35]
json.dump({'version': version, 'commit': git('rev-parse', 'HEAD'), 'dateien': dict(sorted(dateien.items()))}, open('stand.json', 'w'), indent=1, ensure_ascii=False)
git('add', 'stand.json'); git('commit', '-m', 'Veröffentlicht: ' + text)
print(version); print(subprocess.run(['git', 'push', '-u', 'origin', 'HEAD:main'], capture_output=True, text=True).stderr)
