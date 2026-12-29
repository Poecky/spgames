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
- Ordner der Spiele: `papierrennen/`, `nachglut/`, `sunshifter/`, `sternklau/`, `tak/`. Quelle sind die gleichnamigen Artefakte von SP; bearbeitet wird meist dort, veröffentlicht hier (Dateien neu holen, Kopfangaben, `/holen.php`-Zeile und die unten genannten Anpassungen wieder einsetzen).
- Nachglut: die beiden `vorgeschichte-*.mp4` (je rund 7 MB, zu groß für den Artefakt-Abruf) liegen unter `https://nachglut.file-co.de/v2/` und werden von dort gestreamt (`vname`, `vladen` in `web/nachglut/index.html`). Diese alte Website nicht löschen oder umleiten, solange das so ist.
- Alle Spiele teilen sich denselben Browserspeicher: Schlüssel müssen eindeutig sein (`papierrennen…`, `stern1`, `lichtraetsel1`, `nachglut-markt`, `tak-…`) und dürfen nicht umbenannt werden, sonst gehen Spielstände verloren.
- Sunshifter lädt `welt1.js` bis `welt8.js` selbst; bei geänderten Welten neuen Dateinamen vergeben, wegen des Zwischenspeichers von Cloudflare.
- Bilder und Filme der vier älteren Spiele in `web/m/` lagen schon auf dem Server und fehlen in diesem Repository.
