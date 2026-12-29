<?php
// TAK online: Räume mit fünfstelligem Code. Kein Konto nötig, gespeichert werden nur Partiestand und Spielername.
// Unbenutzte Räume werden nach 30 Tagen gelöscht.
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
function raus($a, $code = 200) { http_response_code($code); echo json_encode($a); exit; }

const KOPF = "<?php exit; ?>\n"; // falls die Ablage im Web-Ordner liegt, bleibt der Inhalt unlesbar
$ordner = '';
foreach ([dirname(__DIR__, 2) . '/private/tak', sys_get_temp_dir() . '/tak_' . substr(md5(__DIR__), 0, 8), __DIR__ . '/raeume'] as $d)
  if ((@is_dir($d) || @mkdir($d, 0700, true)) && @is_writable($d)) { $ordner = $d; break; }

if ($_SERVER['REQUEST_METHOD'] !== 'POST') raus(['ok' => $ordner !== '', 'php' => PHP_MAJOR_VERSION . '.' . PHP_MINOR_VERSION]);
if ($ordner === '') raus(['fehler' => 'ablage'], 500);
$roh = file_get_contents('php://input', false, null, 0, 24001);
$ein = strlen($roh) <= 24000 ? json_decode($roh, true) : null;
if (!is_array($ein)) raus(['fehler' => 'anfrage'], 400);
$c = $ein['c'] ?? ''; $k = $ein['k'] ?? '';
if (!is_string($c) || !preg_match('/^[A-Z0-9]{5}$/D', $c) || !is_string($k) || !preg_match('/^[a-z0-9]{20}$/D', $k)) raus(['fehler' => 'anfrage'], 400);

// Partiestand prüfen; die Zugregeln prüft das Spiel selbst
function stand($v) {
  if (!is_array($v)) return null;
  $tok = '/^[a-z0-9]{12}$/D';
  if (!is_int($v['g'] ?? null) || $v['g'] < 1 || $v['g'] > 9999 || !is_string($v['a'] ?? null) || !preg_match($tok, $v['a'])) return null;
  $b = $v['b'] ?? null; if ($b !== null && (!is_string($b) || !preg_match($tok, $b))) return null;
  if (!in_array($v['f'] ?? null, ['a', 'b'], true) || !is_string($v['m'] ?? null) || !preg_match('/^[A-Za-z0-9+<> -]{0,6000}$/D', $v['m'])) return null;
  return ['g' => $v['g'], 'a' => $v['a'], 'b' => $b, 'f' => $v['f'], 'm' => $v['m']];
}

// Bremse je Anschluss: 600 Anfragen pro Minute, 60 unbekannte Codes in 10 Minuten. Gespeichert wird nur eine Prüfsumme der Adresse.
function bremse($ordner, $art, $dauer, $max) {
  $d = "$ordner/bremse"; if (!@is_dir($d) && !@mkdir($d, 0700)) return;
  $f = $d . '/' . $art . substr(hash('sha256', __DIR__ . ($_SERVER['HTTP_CF_CONNECTING_IP'] ?? $_SERVER['REMOTE_ADDR'] ?? '')), 0, 20);
  $h = @fopen($f, 'c+'); if (!$h || !flock($h, LOCK_EX)) return;
  [$ab, $n] = array_map('intval', explode(' ', stream_get_contents($h) . ' 0')) + [0, 0];
  if ($ab < time() - $dauer) { $ab = time(); $n = 0; }
  $n++; rewind($h); ftruncate($h, 0); fwrite($h, "$ab $n"); flock($h, LOCK_UN); fclose($h);
  if (random_int(1, 500) === 1) foreach (glob("$d/*") ?: [] as $x) if (@filemtime($x) < time() - 3600) @unlink($x);
  if ($n > $max) raus(['fehler' => 'langsam'], 429);
}
bremse($ordner, 'a', 60, 600);
if (isset($ein['p']) && strlen(json_encode($ein['p'])) > 9000) raus(['fehler' => 'anfrage'], 400);
$ich = 'p' . substr(hash('sha256', $k), 0, 14); // öffentlich; der Schlüssel k bleibt geheim

$datei = "$ordner/$c.php";
if (!is_file($datei)) {
  if (!empty($ein['weg'])) raus(['ok' => true]);
  bremse($ordner, 'c', 600, 60);
  if (!stand($ein['doc'] ?? null)) raus(['ich' => $ich, 'leute' => [], 'doc' => null, 'v' => 0]); // Raum entsteht erst mit einer Partie
  $alle = glob("$ordner/*.php") ?: []; $n = 0;
  foreach ($alle as $f) { $t = @filemtime($f); if ($t && ($t < time() - 30 * 86400 || ($t < time() - 86400 && !preg_match('/"doc":\{[^}]*"m":"[^"]/', (string)@file_get_contents($f))))) @unlink($f); else $n++; }
  if ($n >= 2000) raus(['fehler' => 'voll'], 503);
}
$h = @fopen($datei, 'c+');
if (!$h || !flock($h, LOCK_EX)) raus(['fehler' => 'ablage'], 500);
$raum = json_decode(substr((string)stream_get_contents($h), strlen(KOPF)), true);
if (!is_array($raum)) $raum = ['leute' => [], 'doc' => null, 'v' => 0];
$jetzt = microtime(true);
foreach ($raum['leute'] as $id => $p) if ($p['t'] < $jetzt - 12) unset($raum['leute'][$id]);

if (!empty($ein['weg'])) unset($raum['leute'][$ich]);
elseif (isset($raum['leute'][$ich]) || count($raum['leute']) < 12)
  $raum['leute'][$ich] = ['t' => $jetzt, 'p' => is_array($ein['p'] ?? null) ? $ein['p'] : []];

$neu = isset($ein['doc']) ? stand($ein['doc']) : null; $alt = $raum['doc'];
if ($neu && $alt) { // nie rückwärts: ältere oder kürzere Stände überschreiben nichts
  if ($neu['g'] < $alt['g'] || ($neu['g'] === $alt['g'] && strlen($neu['m']) < strlen($alt['m']))) $neu = null;
  elseif ($neu['a'] !== $alt['a']) $neu = null;
  elseif ($alt['b'] !== null) $neu['b'] = $alt['b']; // ein besetzter Platz bleibt besetzt
}
if ($neu && $neu != $alt) { $raum['doc'] = $neu; $raum['v']++; }

rewind($h); ftruncate($h, 0);
fwrite($h, KOPF . json_encode(['leute' => (object)$raum['leute'], 'doc' => $raum['doc'], 'v' => $raum['v']])); fflush($h);
flock($h, LOCK_UN); fclose($h);

$andere = [];
foreach ($raum['leute'] as $id => $p) if ($id !== $ich) $andere[] = ['peer' => $id, 'p' => (object)$p['p']];
raus(['ich' => $ich, 'leute' => $andere, 'doc' => $raum['doc'], 'v' => $raum['v']]);
