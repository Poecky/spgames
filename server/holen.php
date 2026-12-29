<?php
// Holt veröffentlichte Versionen von github.com/Poecky/spgames in den Web-Ordner.
// Nur Spieldateien, jede mit Prüfsumme. PHP-Dateien werden nie angenommen, gelöscht wird nichts.
const QUELLE = 'https://raw.githubusercontent.com/Poecky/spgames/';
const ENDUNGEN = 'html|js|css|json|txt|svg|webp|jpg|jpeg|png|gif|ico|mp4|webm|mp3|wav|ogg|m4a|woff2|glb|wasm|csv';
const PAUSE = 300, PAUSE_JETZT = 20, MAX_DATEI = 60000000, MAX_GESAMT = 400000000;

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex');
function raus($a) { echo json_encode($a, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES); exit; }
ignore_user_abort(true); @set_time_limit(280);

$web = __DIR__; $lager = '';
foreach ([dirname($web) . '/private/holen', sys_get_temp_dir() . '/holen_' . substr(md5($web), 0, 8)] as $d)
  if ((@is_dir($d) || @mkdir($d, 0700, true)) && @is_writable($d)) { $lager = $d; break; }
if ($lager === '') raus(['ok' => false, 'fehler' => 'Kein Ordner zum Zwischenspeichern beschreibbar']);
if (!is_writable($web)) raus(['ok' => false, 'fehler' => 'Der Web-Ordner ist für PHP nicht beschreibbar']);

// Nur einer zugleich, und nicht zu oft
$h = fopen("$lager/zustand.json", 'c+');
if (!$h || !flock($h, LOCK_EX | LOCK_NB)) raus(['ok' => true, 'hinweis' => 'Eine Aktualisierung läuft schon']);
$z = json_decode((string)stream_get_contents($h), true) ?: [];
function merke($h, $z) { rewind($h); ftruncate($h, 0); fwrite($h, json_encode($z)); fflush($h); }
$warte = ($z['zuletzt'] ?? 0) + (isset($_GET['jetzt']) ? PAUSE_JETZT : PAUSE) - time();
if ($warte > 0) raus(['ok' => true, 'version' => $z['version'] ?? null, 'hinweis' => "Gerade erst geprüft, wieder in $warte s"]);
$z['zuletzt'] = time(); merke($h, $z);

function lade($pfad, $ziel, $max) { // lädt in eine Datei, liefert Fehlertext oder ''
  $f = fopen($ziel, 'w'); if (!$f) return 'Zwischenspeicher nicht beschreibbar'; $n = 0;
  if (function_exists('curl_init')) {
    $c = curl_init(QUELLE . $pfad);
    curl_setopt_array($c, [CURLOPT_CONNECTTIMEOUT => 10, CURLOPT_TIMEOUT => 120, CURLOPT_USERAGENT => 'spgames', CURLOPT_FOLLOWLOCATION => false,
      CURLOPT_WRITEFUNCTION => function ($c, $s) use ($f, $max, &$n) { $n += strlen($s); return $n > $max ? 0 : fwrite($f, $s); }]);
    curl_exec($c); $code = curl_getinfo($c, CURLINFO_HTTP_CODE); $err = curl_error($c); fclose($f);
    return $code === 200 && $err === '' ? '' : ($err ?: "HTTP $code");
  }
  if (!ini_get('allow_url_fopen')) { fclose($f); return 'PHP darf keine Verbindungen nach außen öffnen'; }
  $q = @fopen(QUELLE . $pfad, 'r', false, stream_context_create(['http' => ['timeout' => 60, 'follow_location' => 0, 'user_agent' => 'spgames']]));
  if (!$q) { fclose($f); return 'GitHub nicht erreichbar'; }
  $n = stream_copy_to_stream($q, $f, $max + 1); fclose($q); fclose($f); return $n > $max ? 'zu groß' : '';
}

// Liste der veröffentlichten Version
$t = "$lager/stand.neu";
if ($e = lade('main/stand.json?' . time(), $t, 500000)) raus(['ok' => false, 'version' => $z['version'] ?? null, 'fehler' => "Liste nicht geladen: $e"]);
$roh = file_get_contents($t); @unlink($t); $s = json_decode($roh, true);
if (!is_array($s) || !preg_match('/^[0-9a-f]{40}$/D', $s['commit'] ?? '') || !is_array($s['dateien'] ?? null) || count($s['dateien']) > 1000 || !is_string($s['version'] ?? null))
  raus(['ok' => false, 'fehler' => 'Die Liste auf GitHub ist ungültig']);
if (($z['liste'] ?? '') === hash('sha256', $roh)) raus(['ok' => true, 'version' => $z['version'], 'hinweis' => 'Alles aktuell']);

// Prüfen, was neu ist
$neu = []; $summe = 0;
foreach ($s['dateien'] as $p => $d) {
  $sum = $d['sha256'] ?? ''; $gr = $d['bytes'] ?? -1;
  if (!is_string($p) || !preg_match('~^(?:[A-Za-z0-9][A-Za-z0-9_-]*/){0,5}[A-Za-z0-9][A-Za-z0-9_.-]*\.(?:' . ENDUNGEN . ')$~D', $p) || preg_match('/\.(?:ph|cgi|pl|py|sh)|\.\./i', $p))
    raus(['ok' => false, 'fehler' => 'Nicht erlaubter Dateiname: ' . mb_substr((string)$p, 0, 80)]);
  if (!is_string($sum) || !preg_match('/^[0-9a-f]{64}$/D', $sum) || !is_int($gr) || $gr < 0 || $gr > MAX_DATEI) raus(['ok' => false, 'fehler' => "Ungültige Angabe zu $p"]);
  for ($o = "$web/$p"; $o !== $web; $o = dirname($o)) if (is_link($o)) raus(['ok' => false, 'fehler' => "Verknüpfung im Weg: $p"]);
  if (is_file("$web/$p") && filesize("$web/$p") === $gr && hash_file('sha256', "$web/$p") === $sum) continue;
  $neu[$p] = [$sum, $gr]; $summe += $gr;
}
if ($summe > MAX_GESAMT) raus(['ok' => false, 'fehler' => 'Die neue Version ist zu groß']);

// Erst alles laden und prüfen, dann tauschen. index.html kommt zuletzt.
$fertig = [];
foreach ($neu as $p => [$sum, $gr]) {
  $t = "$lager/$sum.teil"; $fertig[$p] = $t;
  if (is_file($t) && hash_file('sha256', $t) === $sum) continue; // vom letzten, abgebrochenen Versuch
  $e = lade($s['commit'] . '/web/' . $p, $t, $gr);
  if ($e || hash_file('sha256', $t) !== $sum) { @unlink($t); raus(['ok' => false, 'version' => $z['version'] ?? null, 'fehler' => "$p: " . ($e ?: 'Prüfsumme stimmt nicht'), 'hinweis' => 'Website unverändert']); }
}
uksort($fertig, fn($a, $b) => [str_ends_with($a, '.html'), $a === 'index.html', $a] <=> [str_ends_with($b, '.html'), $b === 'index.html', $b]);
foreach ($fertig as $p => $t) {
  $ziel = "$web/$p"; $o = dirname($ziel);
  if ((!is_dir($o) && !@mkdir($o, 0755, true)) || !@copy($t, "$ziel.neu") || !@chmod("$ziel.neu", 0644) || !@rename("$ziel.neu", $ziel)) { @unlink("$ziel.neu"); raus(['ok' => false, 'fehler' => "$p ließ sich nicht schreiben"]); }
}
foreach (glob("$lager/*.teil") ?: [] as $t) @unlink($t);
$z['liste'] = hash('sha256', $roh); $z['version'] = mb_substr($s['version'], 0, 60); $z['zuletzt'] = time(); merke($h, $z);
raus(['ok' => true, 'version' => $z['version'], 'neu' => array_keys($fertig), 'hinweis' => count($fertig) . ' Dateien aktualisiert']);
