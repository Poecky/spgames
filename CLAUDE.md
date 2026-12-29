# SP Games: Website https://spgames.file-co.de

Alles in `web/` ist die Website. Veröffentlicht wird nur auf ausdrücklichen Zuruf („veröffentlichen“).

- Veröffentlichen: `python3 werkzeug/veroeffentlichen.py "Was neu ist"`. Danach holt der Server die Version über `https://spgames.file-co.de/holen.php?jetzt=1`, sonst beim nächsten Besuch (höchstens alle 5 Minuten). Die Antwort nennt Version und Fehler.
- Zurück: `python3 werkzeug/veroeffentlichen.py --zurueck <Commit>` (den Wert `commit` aus einem früheren `stand.json` nehmen).
- PHP liegt nur zur Ansicht in `server/` und wird nie automatisch übertragen. Änderungen lädt SP selbst per FTP hoch: `tak-server.php` nach `web/tak/server.php`, `holen.php` nach `web/holen.php`.
- Das Repository ist öffentlich: keine Passwörter, Schlüssel oder private Dateien.

## Aufbau
- `web/index.html`: Menü, Liste `SPIELE`. `<base href="/m/">`, Bilder und Filme liegen in `web/m/`.
- Neues Spiel: Eintrag in `SPIELE`, dazu `<id>-klein.jpg`, `<id>-hoch.jpg/.mp4`, `<id>-quer.jpg/.mp4` in `web/m/`, das Spiel in einen eigenen Ordner `web/<name>/`.
- Vorschaubild für WhatsApp: bei jeder Änderung neuer Dateiname (`vorschau-6.jpg` …) und `og:image` anpassen, sonst zeigen Cloudflare und WhatsApp das alte. Dasselbe gilt für andere geänderte Bilder und Filme.
- Aus einem Artefakt übernehmen: `artifact-thumbnail` entfernen, `og:`-Angaben mit voller Adresse, Links zu claude.ai auf die eigenen Adressen ändern.
- `web/tak/`: `server.js` ersetzt die Claude-Schnittstellen room und db durch `server.php`. `netz.js` bleibt unverändert aus dem Artefakt.
- Beide Startseiten rufen am Ende `/holen.php` auf, das muss bleiben.
