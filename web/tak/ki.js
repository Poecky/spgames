// Computergegner. Läuft als Worker, damit das Bild flüssig bleibt (im Test auch direkt).
(self => {
if (!self.TAK) importScripts('regeln.js');
const {kinder, zug, farbe, art, oben, weiter, dran, name} = self.TAK, D4 = [1, -1, 5, -5];
const rand = i => Math.abs(i % 5 - 2) + Math.abs((i / 5 | 0) - 2);
// Wie viele Züge fehlen Farbe f noch zur Straße? (billigster Weg von Rand zu Rand)
const kost = new Int8Array(25), dist = new Int16Array(25);
function fehlt(b, f) {
  for (let i = 0; i < 25; i++) { const s = b[i]; if (!s.length) kost[i] = 2; else { const p = s[s.length - 1], a = p >> 1; kost[i] = (p & 1) === f ? a === 1 ? 5 : 0 : a === 0 ? 4 : a === 1 ? 7 : 12 } }
  let best = 99;
  for (let q = 0; q < 2; q++) {
    dist.fill(99); for (let k = 0; k < 5; k++) { const i = q ? k : k * 5; dist[i] = kost[i] }
    for (let neu = true, r = 0; neu && r < 25; r++) { neu = false; for (let i = 0; i < 25; i++) { const d0 = dist[i]; if (d0 > 30) continue; for (const d of D4) { const j = weiter(i, d); if (j >= 0 && d0 + kost[j] < dist[j]) { dist[j] = d0 + kost[j]; neu = true } } } }
    for (let k = 0; k < 5; k++) best = Math.min(best, dist[q ? 20 + k : k * 5 + 4]);
  }
  return best;
}
function wert(z) { // aus Sicht von Hell
  let w = 0;
  for (let i = 0; i < 25; i++) { const s = z.b[i]; if (!s.length) continue; const t = oben(s), f = farbe(t), a = art(t), v = f ? -1 : 1, m = 4 - rand(i); w += v * (a === 0 ? 100 + 6 * m : a === 1 ? 45 : 60 + 12 * m);
    for (let k = s.length - 2, n = 0; k >= 0 && n < 5; k--, n++) w += farbe(s[k]) === f ? v * (a === 0 ? 28 : 38) : -v * (a === 0 ? 22 : 10) }
  const x = [22, 0]; const g = n => n <= 0 ? 700 : n <= 2 ? 330 : n <= 4 ? 170 : n <= 6 ? 75 : n <= 8 ? 25 : 0;
  w += g(fehlt(z.b, 0)) - g(fehlt(z.b, 1)) + (dran(z) ? -45 : 45);
  const r = Math.min(z.r[0][0], z.r[1][0]); if (r < 7) { const fl = self.TAK.flach(z.b, 0) - self.TAK.flach(z.b, 1); w += fl * (7 - r) * 14 }
  return w;
}
const SIEG = 1e6; let ende = 0, knoten = 0;
const punkte = (n, tiefe, f) => n.res.sieger < 0 ? 0 : n.res.sieger === f ? SIEG - tiefe : -SIEG + tiefe;
function such(z, t, a, b, ply, haupt) {
  if ((++knoten & 63) === 0 && performance.now() > ende) throw 'zeit';
  const f = dran(z), v = f ? -1 : 1; if (t <= 0) return v * wert(z);
  const k = kinder(z); for (const [, n] of k) if (n.res && n.res.sieger === f) return SIEG - ply;
  const l = k.map(([m, n]) => [m === haupt[ply] ? 1e9 : t > 1 ? v * wert(n) : (m.length === 2 ? 5 : m[0] === 'S' ? 0 : 3), m, n]).sort((x, y) => y[0] - x[0]);
  let best = -1e9; for (const [, , n] of l) { const w = n.res ? punkte(n, ply, f) : -such(n, t - 1, -b, -a, ply + 1, haupt); if (w > best) best = w; if (w > a) a = w; if (a >= b) break }
  return best;
}
// Stufen: Suchtiefe, Rechenzeit in ms, Unschärfe der Bewertung, Anteil übersehener Drohungen
const STUFE = {leicht: {tiefe: 1, zeit: 400, unscharf: 240, blind: .45}, mittel: {tiefe: 2, zeit: 1200, unscharf: 60, blind: 0}, schwer: {tiefe: 6, zeit: 2200, unscharf: 6, blind: 0}};
function denke(z, stufe, zeit) {
  const s = STUFE[stufe], f = dran(z), v = f ? -1 : 1; knoten = 0;
  if (z.ply < 2) { const e = [0, 4, 20, 24].filter(i => !z.b[i].length); return {t: name(e[Math.random() * e.length | 0]), tiefe: 0, knoten} }
  const k = kinder(z), sofort = k.filter(([, n]) => n.res && n.res.sieger === f); if (sofort.length) return {t: sofort[0][0], tiefe: 1, w: SIEG, knoten};
  const laerm = () => (Math.random() + Math.random() - 1) * s.unscharf, sieht = Math.random() >= s.blind;
  let l = k.map(([m, n]) => ({m, n, w: n.res ? punkte(n, 1, f) : v * wert(n), l: laerm()})).sort((x, y) => y.w - x.w), fertig = 1; ende = performance.now() + (zeit || s.zeit);
  if (s.tiefe === 1) { if (sieht) for (const x of l) if (!x.n.res && kinder(x.n).some(([, q]) => q.res && q.res.sieger === 1 - f)) x.w = -SIEG }
  else try { for (let t = 2; t <= s.tiefe; t++) {
    const neu = []; let a = -1e9;
    for (const x of l) { const w = x.n.res ? punkte(x.n, 1, f) : -such(x.n, t - 1, -1e9, -(a - s.unscharf * 2 - 1), 1, []); neu.push({...x, w}); a = Math.max(a, w) }
    l = neu.sort((x, y) => y.w - x.w); fertig = t; if (l[0].w > SIEG - 50 || l[0].w < -SIEG + 50) break } } catch (e) { if (e !== 'zeit') throw e }
  l.sort((x, y) => (Math.abs(y.w) > SIEG / 2 ? y.w : y.w + y.l) - (Math.abs(x.w) > SIEG / 2 ? x.w : x.w + x.l));
  return {t: l[0].m, tiefe: fertig, w: l[0].w, knoten};
}
// Beurteilt einen gespielten Zug: bester Zug, dessen Wert und der Wert des gespielten, beide gleich tief gerechnet
function pruef(z, t, zeit = 900) {
  const f = dran(z), v = f ? -1 : 1, k = kinder(z), g = k.find(x => x[0] === t); if (!g) return null; knoten = 0;
  const sofort = k.find(([, n]) => n.res && n.res.sieger === f), eigen = n => n.res ? punkte(n, 1, f) : null;
  if (sofort) return {best: g[1].res?.sieger === f ? t : sofort[0], w: SIEG, g: g[1].res?.sieger === f ? SIEG : eigen(g[1]) ?? v * wert(g[1]), tiefe: 1};
  let l = k.map(([m, n]) => ({m, n, w: n.res ? punkte(n, 1, f) : v * wert(n)})).sort((x, y) => y.w - x.w), aus = null;
  try { for (let d = 2; d <= 3; d++) { ende = d === 2 ? Infinity : performance.now() + zeit; const wg = eigen(g[1]) ?? -such(g[1], d - 1, -1e9, 1e9, 1, []); let a = wg, best = t; const neu = [];
    for (const x of l) { const w = x.m === t ? wg : x.n.res ? punkte(x.n, 1, f) : -such(x.n, d - 1, -1e9, -a, 1, []); neu.push({...x, w}); if (w > a) { a = w; best = x.m } }
    l = neu.sort((x, y) => y.w - x.w); aus = {best, w: a, g: wg, tiefe: d}; if (Math.abs(a) > SIEG / 2) break } } catch (e) { if (e !== 'zeit') throw e }
  return aus;
}
self.KI = {denke, wert, fehlt, pruef};
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) self.onmessage = e => { self.postMessage({nr: e.data.nr, t: e.data.zug ? pruef(e.data.z, e.data.zug) : denke(e.data.z, e.data.stufe).t}) };
})(globalThis);
