// Zwei Spieler über einen Raumcode.
// Live-Kanal (room): schnell, aber ohne Zustellgarantie. Speicher (db): langsamer, bleibt erhalten.
// Jeder Zug geht über beide. Es zählt, was zuerst ankommt; der Abstand wird je Zug gemessen.
// Übertragen wird immer die ganze Partie, daher heilt jede spätere Nachricht eine verlorene.
window.NETZ = (() => {
const AB = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', zuf = (n, a = AB) => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => a[b % a.length]).join('');
const lies = (k, s = localStorage) => { try { return s.getItem(k) } catch { return null } }, merk = (k, v, s) => { try { (s || localStorage).setItem(k, v) } catch {} };
const TOK = /^[a-z0-9]{12}$/, klein = 'abcdefghjkmnpqrstuvwxyz23456789', jetzt = () => performance.now(), warte = ms => new Promise(r => setTimeout(r, ms));
let ich = lies('tak-zweit', (() => { try { return sessionStorage } catch { return null } })() || undefined) || lies('tak-ich'); if (!TOK.test(ich || '')) { ich = zuf(12, klein); merk('tak-ich', ich) }
let room = null, db = null, darf = null, R = null, doc = null, code = '', st = null, aus = [], bereit, verbunden = false, geg = null, dbOk = false, dbFehler = '';
let hoer = {stand() {}, status() {}, revanche() {}};
const N = {messung: [], get code() { return code }, get st() { return st }, get platz() { return !st ? null : st.a === ich ? 'a' : st.b === ich ? 'b' : null }, get live() { return !!R && verbunden }, get speicher() { return dbOk && darf !== false }, get speicherFehler() { return dbFehler }, get gegner() { return geg }, get raumDa() { return !!room }, get dbDa() { return !!db }};
N.hoer = h => Object.assign(hoer, h);
N.farbe = p => p == null ? null : st.f === p ? 0 : 1; // Farbe eines Platzes in der laufenden Runde

N.start = () => bereit ||= (async () => {
  const use = n => window.claude?.use ? Promise.race([window.claude.use(n).catch(() => null), warte(20000).then(() => null)]) : Promise.resolve(null);
  const [r, d, u] = await Promise.all([use('room'), use('db'), use('user')]);
  room = r; db = d; try { darf = u ? await Promise.race([u.can('data.write'), warte(4000).then(() => null)]) : null } catch {}
})();

// Fremde Daten streng prüfen: Form, Plätze und jeder einzelne Zug
function pruef(v) {
  if (!v || typeof v !== 'object' || !Number.isInteger(v.g) || v.g < 1 || v.g > 9999 || !TOK.test(v.a) || (v.b !== null && !TOK.test(v.b)) || !/^[ab]$/.test(v.f) || typeof v.m !== 'string' || v.m.length > 6000) return null;
  const m = v.m ? v.m.split(' ') : []; if (st && st.g === v.g && st.m.join(' ') === v.m) return {g: v.g, a: v.a, b: v.b, f: v.f, m};
  return TAK.spiele(m) ? {g: v.g, a: v.a, b: v.b, f: v.f, m} : null;
}
const pack = () => ({g: st.g, a: st.a, b: st.b, f: st.f, m: st.m.join(' ')});
const vorn = (a, b) => a.every((x, i) => x === b[i]);

// ---------- Vergleich der beiden Kanäle ----------
const an = new Map(), weg = new Map();
function ankunft(key, kanal, neu) {
  if (neu) an.set(key, {}); const e = an.get(key); if (!e || e[kanal]) return; e[kanal] = jetzt();
  if (e.live && e.db) { const d = Math.round(e.db - e.live); zeile(key, {vor: d}); R?.presence({vgl: {k: key, d}}).catch(() => {}) } else hoer.status();
}
function zeile(k, w) { let z = N.messung.find(x => x.k === k); if (!z) { z = {k, ich: false}; N.messung.push(z); if (N.messung.length > 300) N.messung.shift() } Object.assign(z, w); hoer.status(); clearTimeout(zeile.t); zeile.t = setTimeout(sichern, 2500) }
async function sichern() { // Messwerte bleiben im Speicher, damit man sie später auswerten kann
  if (!db || darf === false || !code || !N.platz) return;
  try { await db.doc('vergleich/' + code + '_' + N.platz).set({t: Date.now(), r: N.messung.slice(-200).map(z => ({k: z.k, ich: z.ich, vor: z.vor ?? null, rtt: z.rtt ?? null}))}) } catch {}
}

// ---------- Stand annehmen ----------
function nimm(roh, kanal, von) {
  const v = pruef(roh); if (!v || !code) return;
  if (!st) { st = v; hoer.stand('neu'); return hoer.status() }
  let neu = false, zug = false;
  if (st.a !== v.a) { if (v.g < st.g || (v.g === st.g && v.m.length <= st.m.length)) return; }
  if (v.b && v.b !== st.b && (!st.b || von === st.a || v.g > st.g || v.m.length > st.m.length)) { st.b = v.b; neu = true }
  if (v.g > st.g) { st = {...v, b: v.b || st.b}; neu = true }
  else if (v.g === st.g && v.m.length > st.m.length && vorn(st.m, v.m)) {
    const eins = v.m.length === st.m.length + 1, letzter = v.m[v.m.length - 1], f = (v.m.length - 1) & 1; st.m = v.m; neu = zug = true;
    if (eins && !/^[RWX]/.test(letzter) && N.platz && f !== N.farbe(N.platz)) ankunft(v.g + '.' + v.m.length, kanal, true);
  } else if (v.g === st.g && v.m.length <= st.m.length && v.m.length) ankunft(v.g + '.' + v.m.length, kanal, false);
  if (neu) {
    raumMerk(); hoer.stand(zug ? 'zug' : 'neu'); R?.presence({st: pack()}).catch(() => {});
    if (geg?.w === false || kanal === 'live' && !geg) speichern(); // Gegner darf nicht speichern: dann übernimmt diese Seite
  }
  hoer.status();
}
let schmutz = false, laeuft = false;
async function speichern() {
  if (!db || !doc || darf === false || !N.platz) return; schmutz = true; if (laeuft) return; laeuft = true;
  while (schmutz && doc && st) { schmutz = false; try { await doc.set({...pack(), t: Date.now()}); dbOk = true; dbFehler = '' } catch (e) { dbFehler = e?.code || 'Fehler'; if (/not_permitted|invalid_argument|permission/.test(dbFehler)) { darf = false; R?.presence({w: false}).catch(() => {}) } else if (!schmutz) { schmutz = true; await warte(3000) } } }
  laeuft = false; hoer.status();
}
function senden() {
  const s = pack(), k = st.g + '.' + st.m.length; weg.set(k, jetzt()); if (st.m.length) zeile(k, {ich: true});
  R?.emit('zug', s).catch(() => {}); R?.presence({st: s}).catch(() => {}); raumMerk(); speichern();
}
N.zug = t => { st.m = [...st.m, t]; senden() };

// ---------- Gegner ----------
let revIch = 0;
function leute() {
  if (!R || !st) return;
  const alle = R.peers().filter(p => !p.sameTab && p.kind === 'viewer');
  for (const p of alle) if (p.presence.st) nimm(p.presence.st, 'live', p.presence.d);
  const pl = N.platz, tok = pl === 'a' ? st.b : pl === 'b' ? st.a : null, p = tok && alle.find(x => x.presence.d === tok);
  geg = p ? {n: String(p.presence.n || '').slice(0, 16), da: p.presence.v !== false, w: p.presence.w, re: p.presence.re} : null;
  if (p) { if (geg.n) { merk('tak-gegner', geg.n); raumMerk() } const v = p.presence.vgl; if (v && typeof v.k === 'string' && Number.isFinite(v.d) && N.messung.some(z => z.k === v.k && z.ich && z.vor === undefined)) zeile(v.k, {vor: Math.round(v.d)}) }
  rev(); hoer.status();
}
function rev() { // Revanche, sobald beide wollen: Farben tauschen, beide rechnen denselben neuen Stand aus
  if (N.zu) return hoer.revanche(false, false);
  if (revIch !== st?.g || geg?.re !== st.g) return hoer.revanche(revIch === st?.g, geg?.re === st?.g);
  st = {g: st.g + 1, a: st.a, b: st.b, f: st.f === 'a' ? 'b' : 'a', m: []}; revIch = 0; raumMerk(); hoer.stand('neu'); if (N.platz === 'a') senden(); else R?.presence({st: pack()}).catch(() => {});
}
N.revanche = () => { revIch = st.g; R?.presence({re: st.g}).catch(() => {}); rev() };
N.name = n => { merk('tak-name', n); R?.presence({n}).catch(() => {}) };
N.meinName = () => (lies('tak-name') || '').slice(0, 16);

// ---------- Liste der eigenen Räume ----------
// Je Raum: c Code, n Name des Gegners, p eigener Platz, st letzter bekannter Stand, t wann er sich zuletzt geändert hat
const zuT = m => /^[WX]/.test(m[m.length - 1] || ''); Object.defineProperty(N, 'zu', {get: () => !!st && zuT(st.m)});
const holL = k => { try { const a = JSON.parse(lies(k)); return Array.isArray(a) ? a.filter(e => e && /^[A-Z0-9]{5}$/.test(e.c)) : [] } catch { return [] } };
const legL = (k, a) => merk(k, JSON.stringify(a)); let still = false, kette = Promise.resolve();
const nach = f => { const p = kette.then(f); kette = p.catch(() => {}); return p }; // immer nur ein Raum auf einmal
N.raeume = () => { let a = holL('tak-raeume'); if (!lies('tak-raeume')) { const c = lies('tak-raum'); if (/^[A-Z0-9]{5}$/.test(c || '')) legL('tak-raeume', a = [{c, n: lies('tak-gegner') || '', p: null, st: null, t: Date.now()}]) } return a.map(e => ({...e, n: String(e.n || '').slice(0, 16), zu: !!e.st && zuT(e.st.m)})) };
N.raumName = () => holL('tak-raeume').find(e => e.c === code)?.n || '';
function raumMerk() {
  if (still || !code || !st || !N.platz) return; const a = holL('tak-raeume'), i = a.findIndex(e => e.c === code), e = i < 0 ? {c: code, n: '', t: Date.now()} : a.splice(i, 1)[0], neu = !e.st || e.st.g !== st.g || e.st.m.length !== st.m.length || e.st.b !== st.b;
  Object.assign(e, {p: N.platz, st: {g: st.g, a: st.a, b: st.b, f: st.f, m: [...st.m]}}, geg?.n ? {n: geg.n} : {}, neu ? {t: Date.now()} : {}); a.unshift(e); legL('tak-raeume', a.slice(0, 40));
}
async function hol(c) { // Stand eines Raums lesen, ohne ihn zu betreten
  const d = db?.doc('partien/' + c); if (d?.get) { const s = await d.get(); return s.exists ? s.data() : null }
  if (!/^https?:/.test(location.protocol) || !db) return null;
  const r = await fetch('server.php', {method: 'POST', headers: {'Content-Type': 'application/json'}, cache: 'no-store', body: JSON.stringify({c, k: zuf(20, klein), weg: 1})}); return r.ok ? (await r.json()).doc || null : null;
}
let blickt = false; N.blick = async () => { // im Menü: Hat jemand gezogen?
  if (blickt) return; blickt = true; let anders = false;
  try { for (let i = 0; i < 25 && code; i++) await warte(100); if (code) return; await N.start(); for (const {c, zu} of N.raeume()) { if (code) break; if (zu) continue; let v = null; try { v = await Promise.race([hol(c), warte(5000).then(() => null)]) } catch {} if (!v || code) continue; const w = +v.t; v = pruef(v); if (!v) continue;
    const a = holL('tak-raeume'), e = a.find(x => x.c === c); if (!e || e.st && (v.a !== e.st.a || v.g < e.st.g || v.g === e.st.g && (v.m.length < e.st.m.length || v.m.length === e.st.m.length && v.b === e.st.b))) continue;
    const p = v.a === ich ? 'a' : v.b === ich ? 'b' : null; if (!p) continue; Object.assign(e, {p, st: v, t: w > 1.7e12 && w <= Date.now() ? w : Date.now()}); legL('tak-raeume', a); anders = true } } finally { blickt = false }
  return anders;
};
// art: W Raum schließen (laufende Partie gilt als aufgegeben), X Abbruch ohne Verlierer
N.entfernen = (c, art) => { const a = holL('tak-raeume'), e = a.find(x => x.c === c); legL('tak-raeume', a.filter(x => x.c !== c)); if (lies('tak-raum') === c) merk('tak-raum', ''); if (!e || !e.st || zuT(e.st.m)) return; legL('tak-weg', [...holL('tak-weg').filter(x => x.c !== c), {c, art, e, n: 0}]); return N.aufraeumen() };
N.aufraeumen = () => nach(async () => { // dem Gegner Bescheid geben; klappt es nicht, beim nächsten Mal wieder
  let zurueck = false;
  for (const q of holL('tak-weg')) {
    if (code) break; let gut = false; still = true;
    try { const x = await betreten(q.c, false); if (x === 'kanal') break; if (!x) { const z = N.platz && TAK.spiele(st.m), f = N.platz && N.farbe(N.platz);
        if (!z || N.zu) gut = true; else if (q.art === 'X' && (z.res || TAK.dran(z) === f || st.g !== q.e.st.g || st.m.length !== q.e.st.m.length)) { still = false; raumMerk(); gut = zurueck = true } // er hat doch noch gezogen
        else { N.zug(q.art + f); for (let i = 0; i < 50 && (laeuft || schmutz); i++) await warte(100); await warte(500); gut = dbOk && !dbFehler && darf !== false || !!geg?.da } await N.verlassen() } } catch {} finally { still = false }
    const a = holL('tak-weg'), e = a.find(x => x.c === q.c); if (e && !gut) e.n = (e.n || 0) + 1; legL('tak-weg', a.filter(x => x.c !== q.c || !gut && x.n < 4));
  }
  return zurueck });

// ---------- Raum ----------
N.oeffnen = () => nach(() => betreten(zuf(5), true));
N.beitreten = c => nach(() => betreten(c, false));
async function betreten(roh, neu) {
  const c = String(roh).toUpperCase().replace(/[^A-Z0-9]/g, ''); if (c.length !== 5) return _t('Der Raumcode hat fünf Zeichen.');
  await N.start(); if (!room && !db) return 'kanal'; await N.verlassen();
  try { if (room) { let versuch = 0; for (;;) try { R = await room.join('tak-' + c.toLowerCase()); break } catch (e) { if (++versuch > 1 || e?.code === 'not_permitted') throw e; await warte(700) } } } catch (e) { R = null; if (!db) return 'kanal' }
  code = c; doc = db ? db.doc('partien/' + c) : null; N.messung = []; an.clear(); weg.clear(); st = null; revIch = 0;
  if (R) {
    // Zweites Fenster im selben Browser: eigene Kennung, sonst säße man sich selbst gegenüber
    await R.presence({v: !document.hidden}); for (let i = 0; !neu && i < 25 && !(i > 8 && R.peers().some(p => !p.sameTab && p.presence.d)); i++) await warte(100);
    if (R.peers().some(p => !p.sameTab && p.presence.d === ich)) { ich = zuf(12, klein); try { sessionStorage.setItem('tak-zweit', ich) } catch {} }
    const tot = () => { R = null; verbunden = false; geg = null; hoer.status() };
    aus = [R.on('zug', m => { if (m.sameTab) return; const s = m.data; nimm(s, 'live'); if (s && Number.isInteger(s.g) && typeof s.m === 'string') R?.emit('ack', {k: s.g + '.' + (s.m ? s.m.split(' ').length : 0)}).catch(() => {}) }),
      R.on('ack', m => { const k = m.data?.k; if (m.sameTab || !weg.has(k)) return; const d = Math.round(jetzt() - weg.get(k)); weg.delete(k); if (N.messung.some(z => z.k === k && z.ich)) zeile(k, {rtt: d}) }),
      R.onConnection(x => { verbunden = x; hoer.status() }, tot), R.onPeers(leute)];
  }
  if (neu) st = {g: 1, a: ich, b: null, f: Math.random() < .5 ? 'a' : 'b', m: []};
  let erster; const da = new Promise(r => erster = r);
  if (doc) aus.push(doc.onSnapshot(s => { dbOk = true; const v = s.exists ? s.data() : null; if (v && !s.metadata?.hasPendingWrites) nimm(v, 'db'); if (!s.metadata?.fromCache) erster(); hoer.status() }, e => { dbOk = false; dbFehler = e?.code || 'Fehler'; erster(); hoer.status() }));
  if (!neu) {
    await Promise.race([da, warte(6000)]); for (let i = 0; i < 12 && !st; i++) { if (R) for (const p of R.peers()) if (!p.sameTab && p.presence.st) nimm(p.presence.st, 'live'); if (!st) await warte(200) }
    if (!st) { await N.verlassen(); return _t('Unter {0} ist gerade kein Raum offen. Stimmt der Code?', c) }
    if (N.zu && !N.platz) { await N.verlassen(); return _t('Der Raum {0} wurde geschlossen.', c) }
    if (!st.b && st.a !== ich) { st.b = ich; senden() }
  } else senden();
  if (N.platz && !still) { merk('tak-raum', c); raumMerk(); legL('tak-weg', holL('tak-weg').filter(x => x.c !== c)) }
  R?.presence({d: ich, n: N.meinName(), w: darf !== false, st: pack(), re: null}).catch(() => {});
  leute(); return '';
}
N.verlassen = async () => { if (!code) return; clearTimeout(zeile.t); await Promise.race([sichern(), warte(800)]); aus.forEach(f => f()); aus = []; const r = R; R = null; code = ''; st = null; doc = null; geg = null; verbunden = false; r?.leave().catch(() => {}) };
document.addEventListener('visibilitychange', () => R?.presence({v: !document.hidden}).catch(() => {}));
return N;
})();
