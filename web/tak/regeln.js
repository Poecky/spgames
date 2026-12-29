// TAK 5x5: reine Spielregeln, ohne Anzeige und ohne Netz.
// Stein = Farbe (0 hell, 1 dunkel) + 2 * Art (0 flach, 1 Mauer, 2 Schlussstein)
// Feld = Spalte a-e (0-4) + 5 * Reihe 1-5 (0-4)
// Zug: "c3" flach, "Sc3" Mauer, "Cc3" Schlussstein, "3c3+12" = 3 Steine von c3 nach oben, 1 und 2 ablegen, "R0" = Hell gibt auf
(self => {
const DIR = {'+': 5, '-': -5, '>': 1, '<': -1}, ART = {'': 0, S: 1, C: 2};
const feld = s => 'abcde'.indexOf(s[0]) + 5 * (s[1] - 1), name = i => 'abcde'[i % 5] + (1 + (i / 5 | 0));
const farbe = p => p & 1, art = p => p >> 1, oben = s => s[s.length - 1];
const neu = () => ({b: Array.from({length: 25}, () => []), r: [[21, 1], [21, 1]], ply: 0, res: null});
const dran = z => z.ply & 1;
const weiter = (i, d) => { const x = i % 5; if ((d === 1 && x === 4) || (d === -1 && x === 0)) return -1; const j = i + d; return j < 0 || j > 24 ? -1 : j };
const zaehlt = (s, f) => s.length > 0 && farbe(oben(s)) === f && art(oben(s)) !== 1;

// Kürzeste Straße einer Farbe von Rand zu Rand, sonst null
function strasse(b, f) {
  for (const quer of [0, 1]) {
    const start = [0, 1, 2, 3, 4].map(k => quer ? k : k * 5).filter(i => zaehlt(b[i], f)), von = new Map(start.map(i => [i, -1])), q = [...start];
    for (let h = 0; h < q.length; h++) {
      const i = q[h];
      if (quer ? i >= 20 : i % 5 === 4) { const w = []; for (let k = i; k !== -1; k = von.get(k)) w.unshift(k); return w }
      for (const d of [1, -1, 5, -5]) { const j = weiter(i, d); if (j >= 0 && !von.has(j) && zaehlt(b[j], f)) { von.set(j, i); q.push(j) } }
    }
  }
  return null;
}
const flach = (b, f) => b.reduce((n, s) => n + (s.length && farbe(oben(s)) === f && art(oben(s)) === 0 ? 1 : 0), 0);

function ergebnis(z, zog) {
  for (const f of [zog, 1 - zog]) { const w = strasse(z.b, f); if (w) return {sieger: f, wie: 'strasse', weg: w} }
  if (z.b.every(s => s.length) || z.r.some(r => r[0] + r[1] === 0)) {
    const p = [flach(z.b, 0), flach(z.b, 1)];
    return {sieger: p[0] === p[1] ? -1 : p[0] > p[1] ? 0 : 1, wie: 'flach', punkte: p};
  }
  return null;
}

// Führt einen Zug aus. Liefert die neue Stellung oder null, wenn der Zug nicht erlaubt ist.
// Ohne Stein: "R0" gibt auf. "W0" schließt den Raum (läuft die Partie, gilt das als Aufgabe). "X0" bricht ab, weil der Gegner nicht mehr zieht.
function zug(z, t) {
  const o = /^([RWX])([01])$/.exec(t);
  if (o) { const c = +o[2], n = {...z, mehr: (z.mehr || 0) + 1}; if (o[1] !== 'R') { if (z.zu !== undefined) return null; n.zu = c } if (z.res) return o[1] === 'W' ? n : null;
    if (o[1] === 'X') { if (dran(z) === c) return null; n.res = {sieger: -1, wie: 'abbruch'} } else n.res = {sieger: 1 - c, wie: 'aufgabe'}; return n }
  if (z.res) return null;
  const f = dran(z), n = {b: z.b.slice(), r: z.r.map(r => r.slice()), ply: z.ply + 1, res: null};
  let m = /^([SC]?)([a-e][1-5])$/.exec(t);
  if (m) {
    const k = ART[m[1]], i = feld(m[2]), wer = z.ply < 2 ? 1 - f : f, vor = k === 2 ? 1 : 0;
    if (z.b[i].length || (z.ply < 2 && k) || !n.r[wer][vor]) return null;
    n.r[wer][vor]--; n.b[i] = [wer + 2 * k];
  } else {
    m = /^([1-5])([a-e][1-5])([-+<>])([1-5]{1,4})$/.exec(t);
    if (!m || z.ply < 2) return null;
    const anz = +m[1], i = feld(m[2]), d = DIR[m[3]], ab = [...m[4]].map(Number), s = z.b[i];
    if (s.length < anz || farbe(oben(s)) !== f || ab.reduce((a, b) => a + b) !== anz) return null;
    const hand = s.slice(-anz); n.b[i] = s.slice(0, -anz);
    let j = i;
    for (let k = 0; k < ab.length; k++) {
      j = weiter(j, d); if (j < 0) return null;
      let ziel = n.b[j];
      if (ziel.length && art(oben(ziel)) === 2) return null;
      if (ziel.length && art(oben(ziel)) === 1) {
        // Nur der Schlussstein allein, als letzter Schritt, drückt eine Mauer flach
        if (k !== ab.length - 1 || ab[k] !== 1 || art(hand[0]) !== 2) return null;
        ziel = [...ziel.slice(0, -1), farbe(oben(ziel))];
      }
      n.b[j] = [...ziel, ...hand.splice(0, ab[k])];
    }
  }
  n.res = ergebnis(n, f);
  return n;
}

const TEIL = {}; // alle Aufteilungen von n Steinen auf höchstens 4 Felder
const teile = n => TEIL[n] ||= (() => { const o = []; const g = (r, a) => { if (!r) return o.push(a); if (a.length < 4) for (let k = 1; k <= r; k++) g(r - k, [...a, k]) }; g(n, []); return o })();
function alle(z) { return kinder(z).map(k => k[0]) }
// Alle erlaubten Züge mit der Stellung danach: [Zug, Stellung]
function kinder(z) {
  const o = [], f = dran(z), dazu = t => { const n = zug(z, t); if (n) o.push([t, n]) };
  for (let i = 0; i < 25; i++) {
    const s = z.b[i];
    if (!s.length) { dazu(name(i)); if (z.ply > 1) { dazu('S' + name(i)); dazu('C' + name(i)) } }
    else if (z.ply > 1 && farbe(oben(s)) === f) for (let n = 1; n <= Math.min(5, s.length); n++) for (const d in DIR) for (const a of teile(n)) dazu(n + name(i) + d + a.join(''));
  }
  return o;
}
// Könnte Farbe f mit einem einzigen Zug eine Straße schließen?
function tak(z, f) {
  if (z.res || z.ply < 4) return false;
  const y = (z.ply & 1) === f ? z : {...z, ply: z.ply + 1};
  return kinder(y).some(([, n]) => n.res?.wie === 'strasse' && n.res.sieger === f);
}
const spiele = l => { let z = neu(); for (const t of l) { z = zug(z, t); if (!z) return null } return z };
self.TAK = {neu, zug, alle, kinder, tak, spiele, dran, feld, name, farbe, art, oben, weiter, flach, strasse, DIR};
})(globalThis);
