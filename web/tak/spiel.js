// Anzeige, Eingabe und Ablauf
(async () => {
const $ = i => document.getElementById(i), cv = $('c'), LINK = 'https://spgames.file-co.de/tak/'; // Adresse dieser Seite
const lies = k => { try { return localStorage.getItem(k) } catch { return null } }, merk = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v) } catch {} };
const T = TAK, ruhe = matchMedia('(prefers-reduced-motion:reduce)').matches, el = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k); return e };
let S; const TX = ['', 'Der Kalkstein wird geschnitten', 'Der Basalt wird poliert', 'Die Sonne sucht ihren Weg durchs Laub', 'Die Steine werden gezählt'];
try { S = await Szene(cv, {melde: async i => { LADE(TX[i], i * 20); await new Promise(r => setTimeout(r, 30)) }}) }
catch (e) { console.error(e); $('msg').textContent = e.message === 'webgl' ? 'Dieser Browser kann kein WebGL 2. Bitte Safari oder Chrome aktualisieren.' : 'Die Grafik konnte nicht starten. Bitte die Seite neu laden.'; return }

// ---------- Ton ----------
let au = null, tonAn = lies('tak-ton') !== '0';
const tonStart = () => { if (!tonAn) return; try { au ||= new (window.AudioContext || webkitAudioContext)(); if (au.state === 'suspended') au.resume() } catch {} };
function klack(hell = 1, laut = .5, wann = 0) { if (!au || !tonAn || au.state !== 'running') return; const t = au.currentTime + wann, g = au.createGain(); g.connect(au.destination); g.gain.setValueAtTime(laut, t); g.gain.exponentialRampToValueAtTime(.001, t + .16);
  const b = au.createBuffer(1, au.sampleRate * .03, au.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / d.length * 7); const n = au.createBufferSource(); n.buffer = b;
  for (const [f, q, v] of [[1500 * hell, 9, 1.4], [2900 * hell, 14, .7], [330 * hell, 4, 1.6]]) { const p = au.createBiquadFilter(), w = au.createGain(); p.type = 'bandpass'; p.frequency.value = f * (.95 + Math.random() * .1); p.Q.value = q; w.gain.value = v; n.connect(p).connect(w).connect(g) } n.start(t) }
function klang(tone) { if (!au || !tonAn || au.state !== 'running') return; tone.forEach((f, i) => { const t = au.currentTime + i * .13, o = au.createOscillator(), g = au.createGain(); o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.13, t + .02); g.gain.exponentialRampToValueAtTime(.001, t + 1.1); o.connect(g).connect(au.destination); o.start(t); o.stop(t + 1.2) }) }
addEventListener('pointerdown', tonStart, true);

// ---------- Steine auf dem Brett ----------
let ids = Array.from({length: 25}, () => []), steine = [], lauf = 0, anim = false, T0 = performance.now();
const stein = p => ({p, s: (++lauf * .6180339) % 1, jetzt: null, von: null, nach: null, t: 1, d: .34, hoch: 0, glow: 0});
const glatt = t => t * t * (3 - 2 * t), H = S.H;
function setz(e, q, d = .34, warte = 0) { // Ziel eines Steins; bewegt sich nur, wenn sich das Ziel ändert
  if (e.nach && Math.abs(e.nach.x - q.x) + Math.abs(e.nach.y - q.y) + Math.abs(e.nach.z - q.z) + Math.abs(e.nach.kipp - q.kipp) + Math.abs(e.nach.dreh - q.dreh) < 1e-5) return;
  if (!e.jetzt) e.jetzt = {...q, y: q.y + 1.5};
  if (ruhe) { e.jetzt = q; e.nach = q; e.t = 1; return }
  e.von = e.jetzt; e.nach = q; e.t = -warte / d; e.d = d; e.hoch = Math.min(.5, Math.hypot(q.x - e.von.x, q.z - e.von.z) * .28);
}
// Stellung samt angefangenem Zug in Zielpositionen übersetzen
function ordne(d, warte = 0) {
  const z = ids.map(s => [...s]); let hand = [], hi = -1; geist = null;
  if (wahl?.t === 'stapel') { hand = z[wahl.f].splice(-wahl.n); hi = wahl.f; for (const k of wahl.ab) { hi = T.weiter(hi, wahl.d); z[hi].push(...hand.splice(0, k)) } }
  if (wahl?.t === 'leg') { const f = legFarbe(), p = f + 2 * wahl.k; if (!vorschau || vorschau.p !== p || vorschau.f !== wahl.f) vorschau = Object.assign(stein(p), {f: wahl.f}); geist = vorschau; z[wahl.f].push(geist) } else vorschau = null;
  // Vorschau: der Schlussstein schwebt über einer noch stehenden Mauer
  z.forEach((s, i) => s.forEach((e, h) => { const q = STELLUNG.pose(e.p, i, h * H, e.s); if (h && s[h - 1].p >> 1 === 1) q.y += 2 * MR - H + .1; setz(e, q, d, warte) }));
  hand.forEach((e, h) => { const q = STELLUNG.pose(e.p, hi, (z[hi].length + h) * H + .32, e.s); setz(e, q, d, warte) });
  steine = [...ids.flat(), ...(geist ? [geist] : [])];
}
let geist = null, vorschau = null, wahl = null, artWahl = 0, z = T.neu(), modus = 'menu', letzte = [], schau = false;
// Schlussstein drückt eine Mauer flach: heben, aufschlagen, Mauer kippt unter ihm weg, kurzer Rückprall, Splitter fliegen.
// Die Höhe des Schlusssteins folgt immer der höchsten Kante der kippenden Mauer, so steckt er nie in ihr.
const MR = .335; let druck = null, splitter = [], stoss = 0;
const DZ = {halt: .09, fall: .12, kipp: .27, prall: .3};
function druckAn(w, c, h) {
  const v = c.jetzt, weit = Math.hypot(v.x - c.nach.x, v.z - c.nach.z); w.t = c.t = 1;
  druck = {w, c, wn: w.nach, cn: c.nach, wv: {...w.jetzt}, cv: {...v}, y: h * H, t: 0, auf: 0, an: weit > .2 ? .4 + weit * .07 : .2};
}
const druckRest = () => druck ? Math.max(0, druck.an + DZ.halt + DZ.fall + DZ.kipp + DZ.prall - druck.t) * 1000 : 0;
function druckSchritt(dt) {
  const D = druck, {w, c} = D, W = D.wn, C = D.cn; if (c.nach !== C || w.nach !== W) { if (w.nach === W) w.jetzt = W; if (c.nach === C) c.jetzt = C; druck = null; return }
  D.t += dt; let t = D.t; const oben = D.y + 2 * MR, m = (a, b, u) => a + (b - a) * u, hoch = oben + .46;
  if (t < D.an) { const u = t / D.an, e = glatt(u); c.jetzt = {x: m(D.cv.x, C.x, e), z: m(D.cv.z, C.z, e), y: m(D.cv.y, hoch, glatt(Math.min(1, u * 1.5))), dreh: m(D.cv.dreh, C.dreh, e), kipp: 0}; return }
  if ((t -= D.an + DZ.halt) < 0) { c.jetzt = {...C, y: hoch}; return }
  if (t < DZ.fall) { c.jetzt = {...C, y: m(hoch, oben, (t / DZ.fall) ** 2)}; return }
  if (!D.auf) { D.auf = 1; klack(.8, .5) }
  if ((t -= DZ.fall) < DZ.kipp) { const u = t / DZ.kipp, k = Math.PI / 2 * (1 - u ** 1.5), a = Math.sin(k), b = Math.cos(k); w.jetzt = {x: m(D.wv.x, W.x, u), z: m(D.wv.z, W.z, u), y: D.y + MR * a + H / 2 * b, dreh: m(D.wv.dreh, W.dreh, u * u), kipp: k}; c.jetzt = {...C, y: D.y + 2 * MR * a + H * b, kipp: .1 * Math.sin(u * Math.PI)}; return }
  w.jetzt = W; if (D.auf < 2) { D.auf = 2; stoss = 1; klack(.45, 1); klack(.3, .9, .015); klack(1.3, .25, .09); splittern(w, D.y) }
  const u = (t - DZ.kipp) / DZ.prall; if (u < 1) { c.jetzt = {...C, y: C.y + .09 * Math.sin(u * Math.PI) * (1 - u * .4), kipp: -.05 * Math.sin(u * Math.PI * 2) * (1 - u)}; return }
  c.jetzt = C; druck = null; klack(.7, .35);
}
function splittern(w, y) { const q = w.nach; for (let i = 0; i < 14; i++) { const a = (i + Math.random() * .8) / 14 * 2 * Math.PI, v = .9 + Math.random() * 1.5; splitter.push({p: w.p & 1, s: Math.random(), g: .07 + Math.random() * .1, x: q.x + Math.cos(a) * .36, y: y + .08, z: q.z + Math.sin(a) * .36, vx: Math.cos(a) * v, vy: 1.1 + Math.random() * 1.9, vz: Math.sin(a) * v, d: a, k: a * 3, w: 6 + Math.random() * 10, t: 0}) } }
function splitterSchritt(dt) {
  splitter = splitter.filter(e => (e.t += dt) < 1.15);
  return splitter.map(e => { const vor = e.y; e.vy -= 9.5 * dt; e.x += e.vx * dt; e.z += e.vz * dt; e.y += e.vy * dt;
    const X = Math.round(e.x), Z = Math.round(e.z), d = e.g * H / 2, r = Math.max(Math.abs(e.x), Math.abs(e.z)); let bo = (r < 2.95 ? 0 : -9) + d;
    if (r < 2.4 && Math.hypot(e.x - X, e.z - Z) < .34) { const s = z.b[X + 2 + 5 * (2 - Z)].length * H + d; if (vor >= s - .02) bo = s }
    if (e.y < bo) { e.y = bo; e.vy = e.vy < -.5 ? -e.vy * .3 : 0; e.vx *= .5; e.vz *= .5; e.w *= .4; if (!e.vy) { e.w = 0; e.k = Math.round(e.k / Math.PI) * Math.PI } } e.k += e.w * dt;
    const g = e.g * Math.min(1, (1.15 - e.t) / .3), o = STELLUNG.teil(e.p, null, e.s), M = S.lage([e.x, e.y, e.z], e.d, e.k); for (let j = 0; j < 11; j++) M[j] *= j > 3 && j < 8 ? g * 1.6 : g; o.m = M; return o });
}
function brett(neu) { druck = null; splitter = []; stoss = 0; spurWeg(); endeWeg(); ids = neu.b.map(s => s.map(p => { const e = stein(p); return e })); wahl = null; ordne(); steine.forEach(e => { e.jetzt = e.nach; e.t = 1 }); anim = true }
function ziehe(t) { // einen gültigen Zug auf dem Brett nachvollziehen
  const v = z, n = T.zug(z, t); if (!n) return false; const m = /^([1-5])([a-e][1-5])([-+<>])([1-5]+)$/.exec(t); let d = .36;
  if (m) { let i = T.feld(m[2]); const hand = ids[i].splice(-m[1]); letzte = [i]; for (const k of m[4]) { i = T.weiter(i, T.DIR[m[3]]); ids[i].push(...hand.splice(0, k)); letzte.push(i) } d = .42 }
  else if (t[0] !== 'R') { const i = T.feld(t.replace(/^[SC]/, '')); ids[i] = [wahl?.t === 'leg' && geist && wahl.f === i ? geist : stein(n.b[i][0])]; letzte = [i] }
  let platt = null; n.b.forEach((s, i) => s.forEach((p, h) => { const e = ids[i][h]; if (e.p !== p) platt = [e, ids[i][h + 1], h]; e.p = p }));
  const war = !!wahl; wahl = null; vorschau = null; z = n; ordne(d); if (platt) ruhe ? (klack(.6, .8), klack(.45, .7, .08)) : druckAn(...platt);
  if (t[0] !== 'R') (m ? [...m[4]].slice(platt ? 1 : 0) : [1]).forEach((_, i) => klack((v.ply & 1 ? .82 : 1), .5, (war ? .02 : d * .85) + i * .07)); return true;
}

// ---------- Sonne ----------
// Mit jedem Zug wandert sie ein kleines Stück weiter. Nur dann, damit das Bild beim Nachdenken ganz ruhig steht.
let sonne = 0; const sonnenZiel = () => modus === 'lokal' && !schau || modus === 'ki' || modus === 'netz' ? Math.min(46, z.ply * 1.15) - 8 : 0;
const sonneSetzen = () => { const w = (154 + sonne) * Math.PI / 180; S.sonne([Math.cos(w) * .69, .82, Math.sin(w) * .69]) };

// ---------- Kamera ----------
const K = S.kam; let kam = null, spielKam = null, orb = {d: 0, n: 0, z: 1}, siegT = 0;
const hochkant = () => innerHeight > innerWidth;
function passe() { // Abstand so wählen, dass das Brett zwischen den Leisten Platz hat
  const w = innerWidth, h = innerHeight, seite = getComputedStyle($('unten')).marginTop === '0px' && w > h && $('unten').offsetWidth < w * .4, o = seite && modus === 'lehre' ? 10 : $('oben').getBoundingClientRect().bottom + 6, u = seite ? 10 : h - $('unten').getBoundingClientRect().top + 4, re = seite ? $('unten').offsetWidth + 24 : 0;
  const k = {ziel: [0, .1, 0], dreh: 0, neig: hochkant() ? 1.12 : .92, abst: 10, bild: .56, v: 0}, pk = []; for (const x of [-2.95, 2.95]) for (const y of [2.95, -2.95]) pk.push([x, 0, y]); for (const x of [-2.2, 2.2]) pk.push([x, .75, -2.2]);
  let a = 6, b = 40; const mass = d => { k.abst = d; const q = pk.map(p => S.proj(p, k, w / h)), X = q.map(p => p[0] * w), Y = q.map(p => p[1] * h); return {b: Math.max(...X) - Math.min(...X), o: Math.min(...Y), u: Math.max(...Y)} };
  for (let i = 0; i < 24; i++) { const m = (a + b) / 2, q = mass(m); if (q.b > (w - re) * .97 || q.u - q.o > h - o - u) a = m; else b = m } const q = mass(b); k.abst = b;
  k.v = ((o + (h - u)) / 2 - (q.o + q.u) / 2) / h * 2; k.h = re / w; return k;
}
// Blick je Menüpunkt: Ziel, Drehung, Neigung, Abstand, Blende
const ANS = {
  duell: [[0, .62, 0], 0, .20, 6.6, .05], freund: [[-.95, .66, 0], .62, .20, 4.1, .04], ki: [[.95, .66, 0], -.62, .20, 4.1, .04], auf: [[.3, .5, 0], -1.12, .30, 5.4, .04], zu: [[-.3, .5, 0], 1.12, .30, 5.4, .04], weiter: [[0, .3, .6], .35, .5, 5.4, .03], lokal: [[0, 0, 0], 1.57, .8, 8, .01],
    leicht: [[.95, .5, 0], -.35, .55, 5, .03], mittel: [[.95, .65, 0], -.5, .28, 3.6, .04], schwer: [[1, .85, 0], -.28, .07, 2.6, .05], lehre: [[-.6, .1, .8], -.4, .7, 6, .02], regeln: [[0, 0, 0], 0, 1.2, 9, 0], netz: [[0, .4, -.6], 2.8, .3, 5.6, .04]};
// Die Szene bekommt genau den Platz, den Logo und Menü frei lassen
const menuKam = id => { const [t, d, n, a, bl] = ANS[id], p = hochkant(), H = innerHeight, mh = $('wahl').offsetHeight + H * .03, frei = Math.max(.2, (H - mh - 135) / H); $('load').style.setProperty('--mh', Math.round(mh) + 'px');
  return {ziel: t, dreh: d, neig: n, abst: a * (p ? Math.max(id === 'duell' ? 1.68 : 1.42, Math.min(1.85, .65 / frei)) : 1.2), bild: .6, v: p ? -(mh - 135) / H : -.04, h: p ? 0 : -.44, bl} };
function flug(z, dauer = 1.5) { const a = kam ? {...kam.jetzt} : null; if (!a || ruhe) { kam = {jetzt: z, nach: z, t: 1}; return } let d = z.dreh - a.dreh; d = Math.atan2(Math.sin(d), Math.cos(d)); kam = {von: a, nach: {...z, dreh: a.dreh + d}, jetzt: a, t: 0, d: dauer} }
function spielBlick(sofort) { spielKam = passe(); spielKam.dreh = (modus === 'netz' || modus === 'ki' || modus === 'analyse') && meine() === 1 ? Math.PI : 0; orb = {d: 0, n: 0, z: 1}; flug({...spielKam, bl: 0}, sofort ? .01 : 1.4) }

// ---------- Bildschleife ----------
// guete: Auflösung in Bewegung. Steht das Bild, wird immer in voller Auflösung gezeichnet.
let guete = 1, lahm = 0, ZP = 0, voll = true;
function mass(g = voll ? 1 : guete) { const d = Math.min(devicePixelRatio || 1, 2) * g, q = Math.min(1, Math.sqrt(2.3e6 / (innerWidth * innerHeight * d * d))) * d; S.groesse(Math.max(2, Math.round(innerWidth * q)), Math.max(2, Math.round(innerHeight * q))) }
function schritt(jetzt) {
  const dt = Math.min(.05, (jetzt - T0) / 1000); T0 = jetzt; let weg = anim; anim = false;
  if (kam && kam.t < 1) { kam.t = Math.min(1, kam.t + dt / kam.d); const e = kam.t < .5 ? 4 * kam.t ** 3 : 1 - (-2 * kam.t + 2) ** 3 / 2, a = kam.von, b = kam.nach, m = (x, y) => x + (y - x) * e; kam.jetzt = {ziel: a.ziel.map((x, i) => m(x, b.ziel[i])), dreh: m(a.dreh, b.dreh), neig: m(a.neig, b.neig), abst: m(a.abst, b.abst), bild: m(a.bild, b.bild), v: m(a.v, b.v), h: m(a.h || 0, b.h || 0), bl: m(a.bl || 0, b.bl || 0)}; weg = true }
  if (kam) { const k = kam.jetzt, sp = modus !== 'menu'; Object.assign(K, k, sp ? {dreh: k.dreh + orb.d, neig: Math.max(.3, Math.min(1.5, k.neig + orb.n)), abst: k.abst * orb.z} : {}); S.blende = k.bl || 0; K.scharf = null }
  { const q = sonnenZiel(), d = q - sonne; if (d) { sonne = ruhe || Math.abs(d) < .02 ? q : sonne + d * (1 - Math.exp(-dt * 2.4)); sonneSetzen(); weg = true } }
  if (druck) { druckSchritt(dt); weg = true }
  if (stoss) { stoss = stoss < .02 ? 0 : stoss * Math.exp(-dt * 9); K.abst *= 1 - .022 * stoss * Math.cos((1 - stoss) * 14); weg = true }
  S.teile = steine.map(e => {
    if (e.t < 1) { e.t = Math.min(1, e.t + dt / e.d); const t = glatt(Math.max(0, e.t)), a = e.von, b = e.nach; e.jetzt = {x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t + Math.sin(t * Math.PI) * e.hoch, z: a.z + (b.z - a.z) * t, dreh: a.dreh + (b.dreh - a.dreh) * t, kipp: a.kipp + (b.kipp - a.kipp) * t}; weg = true }
    const q = e.jetzt, o = STELLUNG.teil(e.p, q, e.s, e.glow); o.m = S.lage([q.x, q.y, q.z], q.dreh, q.kipp); return o });
  if (splitter.length) { S.teile.push(...splitterSchritt(dt)); weg = true }
  if (siegT) siegT = 0;
  if (weg && (modus === 'lehre' || modus === 'analyse')) randMal();
  if (spur && modus !== 'menu') { if (spur.P ? !spur.aus : jetzt - spur.t < 3400) weg = true; if (weg || !spur.P) spurMal(jetzt) }
  if (weg) { if (voll && guete < 1) { voll = false; mass() } S.bild(false); if (jetzt - ZP < 200) { lahm = lahm * .9 + (jetzt - ZP) * .1; if (lahm > 34 && guete > .55) { guete *= .8; lahm = 16; voll = false; mass() } } ZP = jetzt } else if (!voll) { voll = true; mass(); S.bild(false) } else S.bild(true);
}
const schleife = j => { schritt(j); requestAnimationFrame(schleife) };
addEventListener('resize', () => { voll = true; mass(); anim = true; if (modus === 'menu') flug(menuKam(akaAn ? 'lehre' : gewaehlt ? seite : 'duell'), .01); else { const a = orb; spielBlick(true); orb = a } });

// ---------- Siegesspur ----------
// Bei einer Straße wandert Sonnenlicht von Rand zu Rand, der Rest des Bretts liegt im Schatten; sonst Nummern auf allen gezählten flachen Steinen
let spur = null; const SCHRITT = .2; const SVG = (t, a, x) => { const e = document.createElementNS('http://www.w3.org/2000/svg', t); for (const k in a) e.setAttribute(k, a[k]); if (x !== undefined) e.textContent = x; return e };
function spurWeg() { spur = null; if (S.licht) { S.licht = null; anim = true } $('spur').replaceChildren() }
function spurAn() {
  spurWeg(); const r = z.res; if (!r) return; const o = i => { const [x, y] = STELLUNG.ort(i), s = z.b[i]; return [x, s.length * H + (s[s.length - 1] >> 1 === 2 ? .28 : 0), y] };
  if (r.weg) { letzte = []; S.hl.fill(0); const a = r.weg, l = a[a.length - 1], q = a[0] % 5 === 0 && l % 5 === 4, p = a.map(STELLUNG.ort), e = (p, d) => q ? [d * 2.5, p[1]] : [p[0], -d * 2.5];
    spur = {P: [e(p[0], -1), ...p, e(p[p.length - 1], 1)], t: performance.now() + 350 + druckRest()} }
  else if (r.punkte) { const n = [0, 0], m = []; for (const f of [r.sieger === 0 ? 1 : 0, r.sieger === 0 ? 0 : 1]) for (let k = 20; k >= 0; k -= 5) for (let j = 0; j < 5; j++) { const i = k + j, s = z.b[i]; if (!s.length || T.farbe(T.oben(s)) !== f || T.art(T.oben(s))) continue; const g = SVG('g', {opacity: 0}); g.append(SVG('circle', {r: 1, fill: f ? '#14171a' : '#fffaf0', stroke: f ? '#e9c476' : '#3a2a14', 'stroke-width': .14}), SVG('text', {'text-anchor': 'middle', dy: '.36em', 'font-size': 1.15, 'font-weight': 700, fill: f ? '#fffaf0' : '#2a2113'}, ++n[f])); m.push({p: o(i), g}) } $('spur').append(...m.map(x => x.g)); spur = {m, t: performance.now() + 350 + druckRest()} }
}
const schirm = p => { const w = innerWidth, h = innerHeight, q = S.proj(p, K, w / h); return [(q[0] - (K.h || 0) / 2) * w, (q[1] + (K.v || 0) / 2) * h] };
// Beschriftung am Brettrand, nur in der Academy: Spalten a bis e, Reihen 1 bis 5
const rand = [0, 1, 2, 3, 4].flatMap(i => [['abcde'[i], [i - 2, 0, 2.73]], [i + 1, [-2.73, 0, 2 - i]]]).map(([t, p]) => { const e = SVG('text', {'text-anchor': 'middle', dy: '.35em', 'font-size': 13, 'font-weight': 700, fill: '#f6e3bd'}, t); $('rand').append(e); return [e, p] });
function randMal() { for (const [e, p] of rand) { const [x, y] = schirm(p); e.setAttribute('x', x.toFixed(1)); e.setAttribute('y', y.toFixed(1)) } }
function spurMal(jetzt) {
  const P = schirm, a = P([-.5, 0, 0]), b = P([.5, 0, 0]), f = Math.hypot(a[0] - b[0], a[1] - b[1]), s = ruhe ? 99 : (jetzt - spur.t) / 1000;
  if (spur.P) { // das Licht erreicht alle SCHRITT Sekunden das nächste Feld, passend zum Klacken
    let r = Math.max(0, s / SCHRITT + .5); const k = Math.max(0, Math.min(1, (s + .3) / .6)), p = [spur.P[0]];
    for (let i = 1; i < spur.P.length; i++) { const [a, b] = [spur.P[i - 1], spur.P[i]], d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (r < d) { p.push([a[0] + (b[0] - a[0]) * r / d, a[1] + (b[1] - a[1]) * r / d]); break } p.push(b); r -= d; if (i === spur.P.length - 1) spur.aus = k === 1 }
    S.licht = {k: glatt(k), p: s > -.05 ? p : []} }
  else spur.m.forEach((x, i) => { const [X, Y] = P(x.p), t = Math.max(0, Math.min(1, (s - i * .11) * 5)); x.g.setAttribute('transform', `translate(${X} ${Y}) scale(${f * .17 * (.4 + .6 * t)})`); x.g.setAttribute('opacity', t) });
}

// ---------- Eingabe ----------
const meine = () => modus === 'netz' ? NETZ.farbe(NETZ.platz) : modus === 'ki' ? ki.f : modus === 'lehre' ? 0 : modus === 'analyse' ? an.f : T.dran(z);
const amZug = () => !z.res && !schau && (modus === 'lokal' || (modus === 'ki' && ki.f === T.dran(z)) || (modus === 'lehre' && !le.fertig && !le.halt && T.dran(z) === 0) || (modus === 'netz' && NETZ.st?.b && meine() === T.dran(z)));
const legFarbe = () => z.ply < 2 ? 1 - T.dran(z) : T.dran(z);
const handRest = () => wahl.n - wahl.ab.reduce((a, b) => a + b, 0);
const ort = () => wahl.ab.reduce(i => T.weiter(i, wahl.d), wahl.f);
function gehtNach(j) { // darf der nächste Stein der Hand auf Feld j?
  if (j < 0) return false; const r = handRest(); if (!r || wahl.ab.length > 3) return false; const s = z.b[j], o = s.length ? T.art(T.oben(s)) : 0;
  return o === 0 || (o === 1 && r === 1 && T.art(T.oben(z.b[wahl.f])) === 2);
}
const naechste = () => wahl?.t !== 'stapel' ? [] : (wahl.ab.length ? [wahl.d] : [1, -1, 5, -5]).filter(d => gehtNach(T.weiter(ort(), d))).map(d => [d, T.weiter(ort(), d)]);
function tipp(i) {
  if (i < 0) return; zeigStapel(i); if (!amZug()) return; const s = z.b[i], f = T.dran(z), v = z.r[f];
  if (wahl?.t === 'stapel') {
    const n = naechste().find(x => x[1] === i);
    if (n) { wahl.d = n[0]; wahl.ab.push(1); klack(1, .3, .2) }
    else if (wahl.ab.length && i === ort() && handRest() && T.art(T.oben(z.b[i]) ?? 0) !== 1) { wahl.ab[wahl.ab.length - 1]++; klack(1, .3, .2) }
    else if (i === wahl.f && !wahl.ab.length) { if (--wahl.n < 1) wahl = null }
    else if (!wahl.ab.length) { wahl = null; return tipp(i) } else return toast('', 'Nur geradeaus weiter, oder „Abbrechen“');
  } else if (!s.length) {
    if (z.ply < 2) artWahl = 0; else if (!v[artWahl === 2 ? 1 : 0]) artWahl = v[0] ? 0 : 2;
    if (wahl?.f === i) return; wahl = {t: 'leg', f: i, k: artWahl};
  } else if (z.ply > 1 && T.farbe(T.oben(s)) === f) wahl = {t: 'stapel', f: i, n: Math.min(5, s.length), d: 0, ab: []};
  else wahl = null;
  nach();
}
function fertig() { if (!wahl) return ''; if (wahl.t === 'leg') return ['', 'S', 'C'][wahl.k] + T.name(wahl.f); if (!wahl.ab.length || handRest()) return ''; return wahl.n + T.name(wahl.f) + Object.keys(T.DIR).find(k => T.DIR[k] === wahl.d) + wahl.ab.join('') }
function nach() { ordne(.24); hud(); anim = true }
$('ab').onclick = () => { wahl = null; nach() };
$('rest').onclick = () => { wahl.ab[wahl.ab.length - 1] += handRest(); klack(1, .4, .2); nach() };
$('ok').onclick = () => { const t = fertig(); if (!t || !amZug() || !ziehe(t)) return; artWahl = 0; buche(t); gezogen(t) };
function buche(t) { if (modus === 'netz') return NETZ.zug(t); if (modus === 'lehre') return; lokal.push(t); const aus = z.res; if (modus === 'ki') merk('tak-ki', aus ? null : JSON.stringify({m: lokal.join(' '), f: ki.f, s: ki.s})); else merk('tak-lokal', aus ? null : lokal.join(' ')) }

let zeiger = new Map(), zug0 = null;
cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); zeiger.set(e.pointerId, [e.clientX, e.clientY]); zug0 = {x: e.clientX, y: e.clientY, o: {...orb}, weit: zeiger.size > 1, ab: null} });
cv.addEventListener('pointermove', e => { if (!zeiger.has(e.pointerId) || modus === 'menu') return; zeiger.set(e.pointerId, [e.clientX, e.clientY]); const p = [...zeiger.values()];
  if (p.length > 1) { const a = Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]); zug0.weit = true; zug0.ab ||= a / (1 / orb.z); orb.z = Math.max(.55, Math.min(1.35, zug0.ab / a)); if (!isFinite(orb.z)) orb.z = 1; anim = true; return }
  const dx = e.clientX - zug0.x, dy = e.clientY - zug0.y; if (!zug0.weit && Math.hypot(dx, dy) < 9) return; zug0.weit = true; orb.d = zug0.o.d - dx * .006; orb.n = zug0.o.n + dy * .005; orb.n = Math.max(-.75, Math.min(.5, orb.n)); anim = true });
const los = e => { if (!zeiger.delete(e.pointerId)) return; if (e.type === 'pointerup' && !zug0.weit && modus !== 'menu') tipp(treffer(e.clientX / innerWidth, e.clientY / innerHeight)) };
cv.addEventListener('pointerup', los); cv.addEventListener('pointercancel', los);
cv.addEventListener('wheel', e => { if (modus === 'menu') return; orb.z = Math.max(.55, Math.min(1.35, orb.z * (1 + e.deltaY * .001))); anim = true }, {passive: true});
function treffer(x, y) { // Strahl gegen die Stapel, sonst gegen die Brettfläche
  const {o, d} = S.strahl(x, y); let best = 1e9, wer = -1;
  for (let i = 0; i < 25; i++) { const [cx, cz] = STELLUNG.ort(i), n = ids[i].length, top = n ? ids[i][n - 1].p >> 1 : 0, h = n ? n * H + (top === 1 ? .5 : top === 2 ? .72 : 0) : .001, w = n ? (top ? .3 : .37) : .5; let a = 0, b = 1e9;
    for (const [oo, dd, lo, hi] of [[o[0], d[0], cx - w, cx + w], [o[1], d[1], 0, h], [o[2], d[2], cz - w, cz + w]]) { const t1 = (lo - oo) / dd, t2 = (hi - oo) / dd; a = Math.max(a, Math.min(t1, t2)); b = Math.min(b, Math.max(t1, t2)) } if (a <= b && a < best) { best = a; wer = i } }
  if (wer >= 0) return wer; const t = -o[1] / d[1], u = Math.floor(o[0] + d[0] * t + 2.5), v = Math.floor(o[2] + d[2] * t + 2.5); return t > 0 && u >= 0 && u < 5 && v >= 0 && v < 5 ? u + 5 * (4 - v) : -1;
}

// ---------- Leisten ----------
const FORM = [f => f ? '<path d="M8 6h16l7 10-7 10H8L1 16z"' : '<rect x="4" y="4" width="24" height="24" rx="4"', f => f ? '<path d="M12 4h8l3 4v16l-3 4h-8l-3-4V8z"' : '<rect x="10" y="3" width="12" height="26" rx="3"', f => f ? '<path d="M16 3a6 6 0 0 1 3.4 11c.6 4 1.600 6 5.600 9v6H7v-6c4-3 5-5 5.600-9A6 6 0 0 1 16 3z"' : '<path d="M16 2l5 6 2 13h4v8H5v-8h4l2-13z"'];
const bildchen = (f, a) => `<svg viewBox="0 0 32 32" aria-hidden="true">${FORM[a](f)} fill="${f ? '#2b3036' : '#efe4cd'}" stroke="${f ? '#9aa0a6' : '#8b7850'}" stroke-width="1.6"/></svg>`;
const NAMEN = () => modus === 'netz' ? [0, 1].map(f => f === meine() ? NETZ.meinName() || 'Du' : NETZ.platz ? NETZ.gegner?.n || (NETZ.st?.b ? lies('tak-gegner') || 'Gegner' : 'Noch frei') : f ? 'Dunkel' : 'Hell') : modus === 'ki' ? [0, 1].map(f => f === ki.f ? NETZ.meinName() || 'Du' : 'Computer') : modus === 'analyse' ? [0, 1].map(f => f === an.f ? 'Du' : an.g) : modus === 'lehre' ? ['Du', 'Dunkel'] : ['Hell', 'Dunkel'];
const med = a => { const s = [...a].sort((x, y) => x - y), h = s.length >> 1; return s.length % 2 ? s[h] : Math.round((s[h - 1] + s[h]) / 2) };
function hud() {
  if (modus === 'menu') return; const nm = NAMEN(), f = T.dran(z), an = amZug();
  [0, 1].forEach(i => { const e = $('s' + i); e.className = 'sp' + (!z.res && f === i ? ' dran' : ''); e.innerHTML = bildchen(i, 0) + '<b></b><small></small>'; const b = e.querySelector('b'); b.textContent = nm[i]; if (modus === 'netz' && NETZ.platz && i !== meine()) b.append(el('i', {className: NETZ.gegner?.da ? 'da' : ''})); e.querySelector('small').textContent = `${z.r[i][0]}+${z.r[i][1]}, ${T.flach(z.b, i)} flach` });
  const lf = legFarbe(), v = z.r[lf];
  $('arten').hidden = !an || wahl?.t === 'stapel'; $('tun').hidden = !wahl;
  $('arten').replaceChildren(...['Flach', 'Mauer', 'Schluss­stein'].map((t, a) => { const b = el('button', {type: 'button'}); b.innerHTML = bildchen(lf, a) + `<span>${t}<small>${a === 2 ? v[1] : a ? 'steht' : 'liegt'}</small></span>`; b.setAttribute('aria-pressed', artWahl === a); b.disabled = (z.ply < 2 && a > 0) || !v[a === 2 ? 1 : 0]; b.onclick = () => { artWahl = a; if (wahl?.t === 'leg') wahl.k = a; nach() }; return b }));
  $('rest').hidden = !(wahl?.t === 'stapel' && wahl.ab.length && handRest() > 0); $('ok').disabled = !fertig();
  let h = '';
  document.body.classList.toggle('ana', modus === 'analyse');
  if (modus === 'analyse') h = ''; else if (schau) h = 'Vorführung'; else if (z.res) h = '';
  else if (modus === 'netz' && NETZ.platz && !NETZ.st?.b) h = 'Warte auf den zweiten Spieler. Code: ' + NETZ.code;
  else if (modus === 'ki' && !an) h = 'Computer (' + ki.s + ') denkt nach …';
  else if (modus === 'lehre' && !an) h = le.fertig ? '' : le.halt ? '' : 'Dunkel antwortet …';
  else if (!an) h = (NETZ.platz ? '' : 'Du schaust zu. ') + nm[f] + ' ist am Zug';
  else if (wahl?.t === 'stapel') { const r = handRest(); h = !r ? 'Passt der Zug so?' : !wahl.ab.length ? `${r} ${r > 1 ? 'Steine' : 'Stein'} in der Hand. Tippe auf ein leuchtendes Nachbarfeld${wahl.n > 1 ? ', oder nochmals auf den Stapel für einen weniger' : ''}.` : `Noch ${r} in der Hand. Gleiches Feld: einer mehr. Nächstes Feld: weiter.` }
  else if (wahl) h = 'Passt der Zug so?';
  else if (modus === 'lehre') h = 'Tippe auf ein Feld oder einen eigenen Stapel'; else h = z.ply < 2 ? (modus === 'lokal' ? nm[f] + ' beginnt mit einem Stein des Gegners' : 'Dein erster Zug: Leg einen Stein deines Gegners') : (modus === 'lokal' ? nm[f] + ' ist am Zug' : 'Du bist am Zug') + ': Feld oder eigenen Stapel antippen';
  document.body.classList.toggle('lehrt', modus === 'lehre'); if (modus === 'lehre') lehrHud();
  $('zur').hidden = !an || !!wahl || !zurueckN(); { const fort = modus === 'netz' && NETZ.platz && NETZ.st?.b && !an && !z.res && wegSeit && performance.now() - wegSeit > 2400; $('ruf').hidden = !fort; if (fort) $('ruf').href = 'https://wa.me/?text=' + encodeURIComponent(`Du bist am Zug bei TAK! Raumcode: ${NETZ.code}\n${LINK}#raum-${NETZ.code.toLowerCase()}`); if (fort) h = nm[f] + ' hat TAK gerade nicht offen' }
  $('hinw').hidden = !h; $('hinw').textContent = h;
  const N = $('netz'); N.hidden = modus !== 'netz'; if (!N.hidden) { N.textContent = (NETZ.live ? 'Verbunden' : 'Verbindung unterbrochen') + ', Raum ' + NETZ.code }
  if (modus === 'analyse') return void (anim = true);
  S.hl.fill(0); if (modus !== 'menu') { letzte.forEach(i => S.hl[i] = 1); if (wahl) letzte.forEach(i => S.hl[i] = 0); naechste().forEach(([, j]) => S.hl[j] = 2); if (wahl?.t === 'stapel' && !wahl.ab.length) S.hl[wahl.f] = 1; if (rat >= 0) S.hl[rat] = 2 } anim = true;
}
let stT; function zeigStapel(i) { const s = z.b[i], b = $('stapel'); clearTimeout(stT); b.hidden = s.length < 2; if (b.hidden) return; b.replaceChildren(el('span', {textContent: `${T.name(i)}: ${s.length} Steine`}), ...[...s].reverse().map(p => el('div', {className: (p & 1 ? 'd ' : '') + ['', 'm', 'c'][p >> 1]}))); stT = setTimeout(() => b.hidden = true, 5000) }
let toT; function toast(t, k = '', ms = 1900) { const e = $('toast'); e.replaceChildren(t, el('small', {textContent: k})); e.style.opacity = 1; clearTimeout(toT); toT = setTimeout(() => e.style.opacity = 0, ms) }

function gezogen(t) {
  if (modus === 'lehre') return pruefe(t);
  hud(); if (z.res) { const z0 = z, los = () => { if (z !== z0 || modus === 'menu') return; druck ? setTimeout(los, 50) : sieg() }; return los() } if (modus === 'ki') kiZug(); const f = 1 - T.dran(z);
  if (t && T.tak(z, f)) { toast('Tak!', NAMEN()[f] + ' droht mit einer fertigen Straße'); klang([523, 784]) }
}
let siegTimer;
function sieg() {
  if (!schau && (modus === 'ki' || modus === 'netz' && NETZ.platz)) merkePartie(z.res); const r = z.res, nm = NAMEN(), ich = (modus === 'netz' && NETZ.platz) || modus === 'ki' ? r.sieger === meine() : null; clearTimeout(siegTimer); hud();
  if (r.weg) { siegT = performance.now(); r.weg.forEach((_, i) => klack(1.1 + i * .08, .45, .35 + druckRest() / 1000 + i * SCHRITT)) }
  if (r.sieger >= 0) setTimeout(() => klang(ich === false ? [392, 330, 262] : [523, 659, 784, 1047]), r.weg ? 1000 : 300);
  const ti = r.sieger < 0 ? 'Unentschieden' : ich === true ? 'Du gewinnst' : nm[r.sieger] + ' gewinnt', hat = i => nm[i] === 'Du' ? 'du hast' : nm[i] === 'Computer' ? 'der Computer hat' : nm[i] + ' hat', gr = t => t[0].toUpperCase() + t.slice(1), leer = z.r.findIndex(x => !(x[0] + x[1]));
  const wie = r.wie === 'strasse' ? 'Die Straße steht von Rand zu Rand.' : r.wie === 'aufgabe' ? gr(hat(1 - r.sieger)) + ' aufgegeben.' : `Niemand hat eine Straße und ${leer < 0 ? 'das Brett ist voll' : hat(leer) + ' keine Steine mehr'}. Es zählen die flachen Steine: ${nm[0]} ${r.punkte[0]}, ${nm[1]} ${r.punkte[1]}.`;
  spurAn(); toast(ti, '', r.weg ? 2300 : 1900); if (schau) { siegTimer = setTimeout(() => geheim(), 4600); return }
  siegTimer = setTimeout(() => { if (!z.res || modus === 'menu') return; const b = [];
    if (modus === 'lokal') b.push(['Neue Partie', lokalNeu]); else if (modus === 'ki') { b.push(['Revanche', () => kiNeu(ki.s, 1 - ki.f)]); const n = {leicht: 'mittel', mittel: 'schwer'}[ki.s]; if (n && ich) b.push(['Weiter mit ' + n, () => kiNeu(n, 1 - ki.f)]) } else if (NETZ.platz) b.push([revText(), () => { NETZ.revanche(); revK() }, 'rev']);
    if ((modus === 'ki' || modus === 'netz' && NETZ.platz) && letztePartie() && z.ply > 6) b.push(['Partie besprechen', () => { const a = letztePartie(); if (modus === 'netz') NETZ.verlassen(); besprechen(a) }]);
    if (zurueckN()) b.push(['Zug zurücknehmen', zurueck]);
    b.push(['Menü', insMenu]); const tippT = ich === false ? warum(r) : ''; if (rat >= 0) S.hl[rat] = 2; $('ende').replaceChildren(el('h2', {textContent: ti}), el('p', {textContent: wie}), ...(tippT ? [el('p', {className: 'rat', textContent: tippT})] : []), el('div', {className: 'row'}, ...b.map(([t, f, c], i) => el('button', {type: 'button', textContent: t, onclick: f, className: (i ? '' : 'haupt ') + (c || '')})))); $('ende').hidden = false; revK(); const o = orb; spielBlick(); orb = o; anim = true }, r.weg ? 2300 : 1900);
}
// Warum verloren? Die Stellung vor dem letzten eigenen Zug nachrechnen
let rat = -1; const zielFeld = t => { const m = /^[1-5]([a-e][1-5])([-+<>])([1-5]+)$/.exec(t); if (!m) return T.feld(t.replace(/^[SC]/, '')); let i = T.feld(m[1]); for (const _ of m[3]) i = T.weiter(i, T.DIR[m[2]]); return i };
function warum(r) {
  const f = 1 - r.sieger;
  if (r.wie === 'flach') { const m = z.b.filter(s => s.length && T.farbe(T.oben(s)) === f && T.art(T.oben(s)) === 1).length, g = z.b.reduce((n, s) => n + (s.length && T.farbe(T.oben(s)) === f ? s.slice(0, -1).filter(p => T.farbe(p) !== f).length : 0), 0); return m > 1 ? `Deine ${m} Mauern belegen Felder, zählen aber nicht. Leg gegen Ende mehr Steine flach.` : g > 2 ? 'Viele Steine liegen übereinander, gezählt wird aber nur der oberste. Verteile deine Stapel rechtzeitig.' : 'Achte gegen Ende darauf, mehr Felder mit flachen Steinen zu belegen.' }
  if (r.wie !== 'strasse') return '';
  const m = modus === 'netz' ? NETZ.st.m : lokal, v = T.spiele(m.slice(0, -2)); if (!v || T.dran(v) !== f || m.length < 4) return '';
  const k = T.kinder(v), siegt = (n, w) => n.res && n.res.sieger === w, sieg = k.find(([, n]) => siegt(n, f)); if (sieg) { rat = zielFeld(sieg[0]); return 'Schade: Mit einem Zug auf das leuchtende Feld hättest du selbst gewonnen.' }
  const gut = k.filter(([, n]) => !n.res && !T.kinder(n).some(([, q]) => siegt(q, 1 - f))).map(x => x[0]); if (!gut.length) return 'Es gab zwei Drohungen gleichzeitig, da half kein Zug mehr. Unterbrich seine Reihe künftig früher.';
  const t = gut.find(x => x[0] === 'S') || gut.find(x => x.length === 2) || gut.find(x => x[0] === 'C') || gut[0]; rat = zielFeld(t); return (t[0] === 'S' ? 'Eine Mauer' : t.length === 2 ? 'Ein flacher Stein' : t[0] === 'C' ? 'Dein Schlussstein' : 'Ein Stapelzug') + ' auf dem leuchtenden Feld hätte das im Zug davor verhindert.';
}
function endeWeg() { rat = -1; $('ende').hidden = true }
let revStand = [false, false]; const revText = () => revStand[0] ? 'Warte auf den Gegner' : revStand[1] ? 'Revanche annehmen' : 'Revanche'; const revK = () => { const b = $('ende').querySelector('.rev'); if (b) { b.textContent = revText(); b.disabled = revStand[0] } };

// ---------- Karten ----------
let vorher; function karte(ti, inhalt, knoepfe = [['Schließen', zu]]) { if ($('pop').hidden) vorher = document.activeElement; $('card').replaceChildren(el('h2', {textContent: ti}), ...inhalt, el('div', {className: 'row'}, ...knoepfe.map(([t, f, c]) => t instanceof Node ? t : el('button', {type: 'button', textContent: t, onclick: f, className: c || ''})))); $('card').scrollTop = 0; $('pop').hidden = false; $('card').querySelector('input,button')?.focus({preventScroll: true}) }
function zu() { $('pop').hidden = true; vorher?.focus?.({preventScroll: true}) }
$('pop').addEventListener('pointerdown', e => { if (e.target === $('pop')) zu() });
const p = t => el('p', {textContent: t}), feldN = () => { const i = el('input', {id: 'nam', maxLength: 16, value: NETZ.meinName(), autocomplete: 'off', placeholder: 'Spieler'}); return el('label', {}, 'Dein Name', i) };
const name = () => NETZ.name(($('nam')?.value || '').trim().slice(0, 16));
const KEIN = 'Der Spielserver antwortet gerade nicht. Prüfe deine Internetverbindung und lade die Seite neu. Am selben Gerät könnt ihr trotzdem spielen.';
function oeffnen() { const f = el('p', {className: 'fehl'}); karte('Raum öffnen', [p('Du bekommst einen Code mit fünf Zeichen. Wer ihn eingibt, spielt gegen dich.'), feldN(), f], [['Raum öffnen', async e => { name(); e.target.disabled = true; f.textContent = 'Verbindung wird aufgebaut …'; const x = await NETZ.oeffnen(); if (x) { e.target.disabled = false; return x === 'kanal' ? karte('Keine Verbindung', [p(KEIN)], [['Am selben Gerät spielen', () => { zu(); lokalStart() }], ['Schließen', zu, 'zart']]) : f.textContent = x } netzStart(); einladen() }], ['Abbrechen', zu, 'zart']]) }
function einladen() {
  const c = NETZ.code, url = LINK ? LINK + '#raum-' + c.toLowerCase() : '', txt = `Spiel mit mir eine Partie TAK! Raumcode: ${c}` + (url ? '\n' + url : ''), k = el('button', {type: 'button', textContent: 'Einladung kopieren', className: 'zart', onclick: async () => { try { await navigator.clipboard.writeText(txt); k.textContent = 'Kopiert' } catch { k.textContent = 'Bitte Code abtippen' } }});
  karte('Dein Raumcode', [el('div', {className: 'gross', textContent: c}), p('Sobald dein Gegner den Code eingibt, geht es los. Lass die Seite offen.')], [[el('a', {className: 'knopf', href: 'https://wa.me/?text=' + encodeURIComponent(txt), target: '_blank', rel: 'noopener', textContent: 'Per WhatsApp senden'})], [k], ['Zum Brett', zu, 'zart']].map(x => x.length === 1 ? [x[0]] : x)) }
function beitreten(vor = '') { const f = el('p', {className: 'fehl'}), i = el('input', {id: 'cod', className: 'code', maxLength: 7, value: vor, autocomplete: 'off', autocapitalize: 'characters', spellcheck: false}); const los = async () => { name(); f.textContent = 'Raum wird gesucht …'; const x = await NETZ.beitreten(i.value); if (x) return x === 'kanal' ? karte('Keine Verbindung', [p(KEIN)], [['Am selben Gerät spielen', () => { zu(); lokalStart() }], ['Schließen', zu, 'zart']]) : f.textContent = x; zu(); netzStart(); if (!NETZ.platz) toast('Zuschauer', 'Beide Plätze sind schon besetzt') }; i.onkeydown = e => { if (e.key === 'Enter') los() };
  karte('Raum beitreten', [el('label', {}, 'Raumcode', i), feldN(), f], [['Beitreten', los], ['Abbrechen', zu, 'zart']]) }
const RB = (g, t) => `<svg viewBox="0 0 96 72" aria-hidden="true"><rect width="96" height="72" rx="5" fill="#c79a5e"/><path d="M0 24h96M0 48h96M24 0v72M48 0v72M72 0v72" stroke="#8a6233" stroke-width="1.2"/>${g}</svg>`, h_ = (x, y, w = 17, h = 17) => `<rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="2.500" fill="#f4ead6" stroke="#8b7850"/>`, d_ = (x, y) => `<path d="M${x - 5} ${y - 8}h10l5 8-5 8h-10l-5-8z" fill="#2b3036"/>`;
function regeln() {
  const L = [[h_(12, 36) + h_(36, 36) + h_(60, 36) + h_(84, 36), 'Ziel', 'Verbinde zwei gegenüberliegende Ränder mit einer Straße aus eigenen Steinen. Sie darf abbiegen, aber nicht diagonal laufen.'],
    [d_(36, 36) + h_(60, 36), 'Eröffnung', 'Jeder legt zuerst einen flachen Stein des Gegners. Danach spielt jeder mit seinen eigenen Steinen, Hell zieht als Erster.'],
    [h_(12, 36) + h_(36, 36, 6, 20) + '<path d="M60 22l5 5 2 13h4v7H49v-7h4l2-13z" fill="#f4ead6" stroke="#8b7850"/>' + d_(84, 36), 'Legen', 'Auf ein leeres Feld: flach (zählt zur Straße), als Mauer (blockt, zählt nicht) oder als Schlussstein (zählt zur Straße, niemand kann ihn überdecken). Jeder hat 21 Steine und einen Schlussstein.'],
    [d_(12, 38) + h_(12, 31) + h_(36, 36) + h_(60, 36) + '<path d="M18 16h54m-7-5l7 5-7 5" fill="none" stroke="#33281a" stroke-width="2.200"/>', 'Oder ziehen', 'Liegt dein Stein oben, gehört dir der Stapel. Nimm bis zu fünf Steine und zieh geradeaus. Auf jedem Feld bleibt mindestens der unterste Stein aus deiner Hand liegen.'],
    [h_(36, 36, 6, 20) + '<path d="M12 22l5 5 2 13h4v7H1v-7h4l2-13z" fill="#2b3036"/><path d="M22 14h16m-6-5l6 5-6 5" fill="none" stroke="#33281a" stroke-width="2.200"/>', 'Mauer brechen', 'Nur der Schlussstein drückt eine Mauer flach. Diesen letzten Schritt muss er allein machen.'],
    [h_(12, 12) + d_(36, 12) + h_(60, 12) + d_(84, 12) + d_(12, 36) + h_(36, 36) + h_(60, 36) + d_(84, 36) + h_(12, 60) + d_(36, 60) + h_(60, 60) + h_(84, 60), 'Ohne Straße', 'Ist das Brett voll oder hat jemand keine Steine mehr, gewinnt, wer mehr flache Steine oben liegen hat. Entstehen zwei Straßen mit einem Zug, gewinnt, wer gezogen hat.']];
  karte('So wird gespielt', L.map(([g, t, x]) => { const e = el('div', {className: 'regel'}); e.innerHTML = RB(g); e.append(el('p', {}, el('b', {textContent: t}), x)); return e }).concat(p('„Tak!“ erscheint, wenn eine Straße mit dem nächsten Zug fertig wäre. Mit einem Finger drehst du das Brett, mit zweien zoomst du. Die Regeln stammen von James Ernest und Patrick Rothfuss.')), [['Verstanden', zu]]);
}
function verbindung() {
  const m = NETZ.messung.length ? NETZ.messung : (() => { try { return JSON.parse(lies('tak-mess') || '[]') } catch { return [] } })(), v = m.filter(x => Number.isFinite(x.vor)), r = m.map(x => x.rtt).filter(Number.isFinite), mx = Math.max(100, ...v.map(x => Math.abs(x.vor))), g = el('div', {className: 'mess'});
  const ms = a => a.length ? med(a) + ' ms' : '–'; g.append(...[[ms(r), 'Live-Kanal, hin und zurück (Median)'], [ms(v.map(x => x.vor)), 'Speicher kommt später (Median)'], [v.length ? `${v.filter(x => x.vor >= 0).length} von ${v.length}` : '–', 'Züge, bei denen Live schneller war']].map(([a, b]) => el('div', {}, el('b', {textContent: a}), b)));
  const zl = v.slice(-12).reverse().map(x => { const e = el('div', {className: 'balk'}), i = el('i', {className: x.vor < 0 ? 'v' : ''}); i.style.width = Math.max(2, Math.abs(x.vor) / mx * 100) + '%'; e.append(el('span', {textContent: 'Zug ' + String(x.k).split('.')[1]}), i, el('span', {textContent: (x.vor < 0 ? '−' : '+') + Math.abs(x.vor) + ' ms'})); return e });
  karte('Live gegen Speicher', [p('Jeder Zug geht über beide Wege. Gespielt wird mit dem, der zuerst ankommt. Der Abstand wird immer auf dem Gerät gemessen, das den Zug empfängt.'), g, ...zl, p(v.length ? 'Plus heißt: Der Speicher kam später als der Live-Kanal.' : 'Noch keine Messwerte. Sie entstehen beim Spielen auf zwei Geräten.'), ...(NETZ.speicherFehler ? [p('Speicher: ' + NETZ.speicherFehler + '. Nur Eingeladene mit Schreibrecht können speichern.')] : [])]);
}
$('netz').onclick = () => { if (NETZ.platz && !NETZ.st?.b) einladen() };
$('mb').onclick = () => { if (modus === 'lehre') return lektionen(LEHRE[le.i].k, true); if (modus === 'analyse') return akademie(); if (schau) { schau = false; return insMenu() } karte('Pause', modus === 'netz' ? [p('Raum ' + NETZ.code)] : [], [['Weiterspielen', zu], ['Regeln', regeln, 'zart'], ...(modus === 'netz' && NETZ.platz && !NETZ.st.b ? [['Einladung', einladen, 'zart']] : []), ...(modus === 'lokal' ? [['Neue Partie', () => { zu(); lokalNeu() }, 'zart']] : modus === 'ki' ? [['Neue Partie', () => computer(true), 'zart']] : []), ...(!z.res && z.ply > 1 && (modus === 'lokal' || modus === 'ki' || NETZ.platz) ? [['Aufgeben', () => karte('Aufgeben?', [p('Damit gewinnt der Gegner diese Partie.')], [['Aufgeben', () => { zu(); const t = 'R' + meine(); wahl = null; if (ziehe(t)) { buche(t); gezogen() } }], ['Weiterspielen', zu, 'zart']]), 'zart']] : []), ['Zum Menü', () => { zu(); insMenu() }, 'zart']]) };

// ---------- Partien ----------
let lokal = [];
function anfang(m) { clearTimeout(fahrt); modus = m; if (m !== 'ki') ki.nr++; le.nr++; schau = false; siegT = 0; clearTimeout(siegTimer); document.body.classList.remove('menu'); $('load').hidden = true; letzte = []; $('stapel').hidden = true }
function lade(zuege) { z = T.spiele(zuege) || T.neu(); brett(z) }
// ---------- Gegen den Computer ----------
const ki = {f: 0, s: 'mittel', nr: 0}; let arbeiter = null, direkt = null;
function frage(z, stufe, zug) { // rechnet im Hintergrund; ohne Worker ersatzweise direkt
  const nr = ++ki.nr, da = f => new Promise(async (gut, schlecht) => {
    if (arbeiter === null) try { arbeiter = new Worker('ki.js') } catch { arbeiter = false }
    if (!arbeiter) return schlecht(); arbeiter.onmessage = e => e.data.nr === nr && gut(e.data.t); arbeiter.onerror = () => { arbeiter = false; schlecht() }; arbeiter.postMessage({nr, z, stufe, zug}) });
  return da().catch(async () => { direkt ||= new Promise((g, n) => document.body.append(el('script', {src: 'ki.js', onload: g, onerror: n}))); await direkt; await new Promise(r => setTimeout(r, 60)); return zug ? KI.pruef(z, zug, 500) : KI.denke(z, stufe, 500).t }).then(t => nr === ki.nr ? t : null);
}
async function kiZug() { if (z.res || modus !== 'ki' || T.dran(z) === ki.f) return; const t0 = performance.now(), t = await frage(z, ki.s); await new Promise(r => setTimeout(r, Math.max(0, 750 - performance.now() + t0))); if (!t || modus !== 'ki' || z.res || T.dran(z) === ki.f || !ziehe(t)) return; buche(t); gezogen(t) }
function kiNeu(s, f) { ki.nr++; ki.s = s; ki.f = f; merk('tak-stufe', s); lokal = []; merk('tak-ki', null); anfang('ki'); lade([]); hud(); spielBlick(); toast(s[0].toUpperCase() + s.slice(1), STUFEN[s], 2600); kiZug() }
const STUFEN = {leicht: 'Übersieht manche Drohung. Gut für die ersten Partien.', mittel: 'Sieht jede Drohung und deinen nächsten Zug voraus.', schwer: 'Rechnet mehrere Züge voraus und stellt dir Doppeldrohungen.'};
function kiStand() { try { const a = JSON.parse(lies('tak-ki')); return a && a.s in STUFEN && T.spiele(a.m.split(' ').filter(Boolean)) ? a : null } catch { return null } }
function kiWeiter(a) { if (!a) return; ki.nr++; ki.s = a.s; ki.f = a.f ? 1 : 0; lokal = a.m.split(' ').filter(Boolean); anfang('ki'); lade(lokal); hud(); spielBlick(); kiZug() }
function computer(neu) {
  const a = neu ? null : kiStand();
  karte('Gegen den Computer', Object.entries(STUFEN).map(([s, t]) => { const b = el('button', {type: 'button', className: 'stufe', onclick: () => { zu(); kiNeu(s, 0) }}, el('b', {textContent: s[0].toUpperCase() + s.slice(1)}), el('small', {textContent: t})); return b }).concat(p('Du beginnst mit Hell. Bei jeder Revanche wechseln die Farben.')),
    [...(a ? [['Partie fortsetzen (' + a.s + ')', () => { zu(); kiWeiter(a) }]] : []), ['Schließen', zu, 'zart']]) }

// ---------- Zurücknehmen ----------
// Gegen den Computer bis vor den eigenen letzten Zug, am selben Gerät genau einen Zug. Online nicht.
const zurueckN = () => { const n = lokal.length; if (schau || !n || /^R/.test(lokal[n - 1])) return 0; if (modus === 'lokal') return 1; if (modus !== 'ki') return 0; const k = (n - 1) % 2 === ki.f ? 1 : 2; return k <= n && !(k === 1 && !z.res) ? k : 0 };
function zurueck() { const k = zurueckN(); if (!k) return; clearTimeout(siegTimer); ki.nr++; const ende = !!z.res; lokal = lokal.slice(0, -k); merk(modus === 'ki' ? 'tak-ki' : 'tak-lokal', modus === 'ki' ? JSON.stringify({m: lokal.join(' '), f: ki.f, s: ki.s}) : lokal.join(' ')); siegT = 0; letzte = []; $('toast').style.opacity = 0; $('stapel').hidden = true; lade(lokal); klack(.9, .4); hud(); if (ende) { const o = orb; spielBlick(); orb = o } if (modus === 'ki') kiZug() }
$('zur').onclick = zurueck;

// ---------- Tutorial ----------
const le = {i: 0, fertig: false, halt: false, stufe: 0, nr: 0, tipp: 0}, geschafft = () => new Set((lies('tak-lehre') || '').split(',').filter(Boolean).map(Number));
const imKap = k => LEHRE.map((L, i) => i).filter(i => LEHRE[i].k === k);
function lehrHud() { const L = LEHRE[le.i], K = imKap(L.k), pos = K.indexOf(le.i), n = K[pos + 1], tp = L.tipps || []; $('lt').textContent = `${pos + 1}/${K.length}  ${L.t.replace('Übung: ', '')}`; $('lx').textContent = le.text || L.x; $('lehr').className = le.fertig ? 'gut' : le.halt ? 'nein' : '';
  $('ltipp').hidden = !le.tipp || le.fertig || le.stufe > 0; $('ltipp').textContent = le.tipp ? `Tipp ${le.tipp}: ${tp[le.tipp - 1]}` : '';
  const hilfe = le.tipp < tp.length && !le.stufe ? el('button', {textContent: le.tipp ? 'Noch ein Tipp' : 'Tipp', onclick: () => { const h = le.halt; le.tipp++; if (h) lektion(le.i); else { hud(); spielBlick() } }}) : el('button', {textContent: 'Lösung zeigen', onclick: loesung});
  $('lb').replaceChildren(...(le.fertig ? [el('button', {className: 'haupt', textContent: n !== undefined ? (LEHRE[n].u && !L.u ? 'Zu den Übungen' : 'Weiter') : 'Fertig', onclick: () => n !== undefined ? lektion(n) : kapitelEnde(L.k)}), el('button', {textContent: 'Nochmal', onclick: () => lektion(le.i)})] : le.halt ? [el('button', {className: 'haupt', textContent: 'Nochmal versuchen', onclick: () => lektion(le.i)}), hilfe] : wahl ? [] : [hilfe]));
  $('arten').hidden ||= le.i < 2 || L.art === 'frei' }
function lektion(i) { if (i !== le.i || le.fertig) le.tipp = 0; le.nr++; Object.assign(le, {i, fertig: false, halt: false, stufe: 0, text: ''}); if (modus !== 'lehre') anfang('lehre'); siegT = 0; letzte = []; $('stapel').hidden = true; const L = LEHRE[i]; z = stell(L.b, L.ply ?? 10); brett(z); artWahl = 0; hud(); spielBlick() }
const lob = t => { le.fertig = true; le.text = t; const g = geschafft(); g.add(le.i); merk('tak-lehre', [...g].join(',')); if (z.res) spurAn(); if (z.res?.weg) { siegT = performance.now(); z.res.weg.forEach((_, i) => klack(1.1 + i * .08, .45, .35 + druckRest() / 1000 + i * SCHRITT)) } setTimeout(() => klang([523, 659, 784]), 500); hud() };
const gewinnt = (y, f) => T.kinder(y).some(([, n]) => n.res?.sieger === f);
async function pruefe() { const L = LEHRE[le.i], nr = le.nr, nein = t => { le.halt = true; le.text = t; klang([330, 262]); hud() }; hud();
  if (L.art === 'frei') return lob(L.gut); if (L.art === 'gewinn') return z.res?.sieger === 0 && z.res.wie === 'strasse' ? lob(L.gut) : nein(L.nein); if (L.art === 'zaehlen') return z.res?.sieger === 0 ? lob(L.gut) : nein(L.nein);
  if (L.art === 'abwehr') return !z.res && !gewinnt(z, 1) ? lob(L.gut) : nein(L.nein);
  if (le.stufe) return z.res?.sieger === 0 ? lob(L.gut) : nein('Du hattest den Gewinn schon auf dem Brett. Eine der beiden Drohungen war noch offen.');
  if (z.res || !T.kinder(z).every(([, n]) => n.res ? n.res.sieger === 0 : gewinnt(n, 0))) return nein(L.nein);
  le.stufe = 1; le.text = 'Richtig! Dunkel kann nur eine Drohung abwehren.'; hud(); const t = await frage(z, 'mittel'); await new Promise(r => setTimeout(r, 900)); if (nr !== le.nr || !t) return; ziehe(t); if (z.res?.sieger === 0) return lob(L.gut); le.text = 'Dunkel hat eine Drohung abgewehrt. Jetzt schließ die andere Straße.'; hud() }
function loesung() { const s = le.stufe && !le.halt; if (!s) { const i = le.i; lektion(i) } le.halt = false; const t = s ? T.kinder(z).find(([, n]) => n.res?.sieger === 0)[0] : LEHRE[le.i].l, nr = le.nr; setTimeout(() => { if (nr !== le.nr) return; ziehe(t); gezogen(t) }, s ? 100 : 700) }
function lektionen(k = 0, pause) { const g = geschafft(), K = imKap(k), weiter = K.find(i => !g.has(i)), li = f => K.filter(f).map(i => el('button', {type: 'button', className: 'lek' + (g.has(i) ? ' da' : ''), textContent: `${K.indexOf(i) + 1}  ${LEHRE[i].t.replace('Übung: ', '')}`, onclick: () => { zu(); lektion(i) }}));
  karte(KAPITEL[k][0], k ? li(() => true) : [el('h3', {textContent: 'Lektionen'}), ...li(i => !LEHRE[i].u), el('h3', {textContent: 'Übungen'}), ...li(i => LEHRE[i].u)],
    pause ? [['Zurück zum Brett', zu], ['Academy', () => { zu(); akademie() }, 'zart'], ['Zum Menü', () => { zu(); insMenu() }, 'zart']] : [[weiter === undefined || weiter === K[0] ? 'Starten' : 'Weiter bei ' + (K.indexOf(weiter) + 1), () => { zu(); lektion(weiter ?? K[0]) }], ['Schließen', zu, 'zart']]) }
function kapitelEnde(k) { const g = geschafft(), alle = imKap(k).every(i => g.has(i)), n = KAPITEL.findIndex((_, j) => imKap(j).some(i => !g.has(i)));
  akademie(); karte(alle ? 'Kapitel geschafft' : 'Ende des Kapitels', [p(alle ? 'Alle Aufgaben in „' + KAPITEL[k][0] + '“ sind gelöst.' : 'Ein paar Aufgaben in diesem Kapitel sind noch offen.')], [...(n >= 0 ? [[n === k ? 'Offene Aufgabe' : 'Weiter: ' + KAPITEL[n][0], () => { zu(); lektion(imKap(n).find(i => !g.has(i))) }]] : []), ['Zur Übersicht', zu, 'zart']]) }

// ---------- Academy: Übersicht ----------
const letztePartie = () => { try { const a = JSON.parse(lies('tak-partie')); return a && (a.f === 0 || a.f === 1) && T.spiele(a.m.split(' ')) ? a : null } catch { return null } };
let akaAn = false;
function akademie() {
  if (modus !== 'menu') insMenu(); akaAn = true; clearTimeout(fahrt); const g = geschafft(), a = letztePartie(), m = $('menue'); m.className = 'aka'; document.body.classList.add('akab');
  m.replaceChildren(el('div', {className: 'akopf'}, el('h2', {textContent: 'Academy'}), el('button', {type: 'button', textContent: 'Zurück', onclick: () => { akaAn = false; zeig(false) }})),
    ...(a ? [el('button', {type: 'button', className: 'bespr', onclick: () => { tonStart(); besprechen(a) }}, el('b', {textContent: 'Letzte Partie besprechen'}), el('small', {textContent: `Gegen ${a.g}, ${a.e}`}))] : []),
    ...KAPITEL.map(([n, t], k) => { const K = imKap(k), d = K.filter(i => g.has(i)).length, s = d === K.length ? 5 : Math.min(4, Math.ceil(d / K.length * 5 - 1e-9)); return el('button', {type: 'button', className: 'kap', onclick: () => { tonStart(); klack(1, .35); const w = K.find(i => !g.has(i)); d && d < K.length || !d && k ? lektion(w) : lektionen(k) }}, el('span', {}, el('b', {textContent: n}), el('small', {textContent: t})), el('span', {className: 'st', role: 'img', ariaLabel: `${d} von ${K.length} gelöst`}, ...[0, 1, 2, 3, 4].map(i => el('i', {className: i < s ? 'da' : ''})))) }));
  m.scrollTop = 0; flug(menuKam('lehre'), 1.6);
}

// ---------- Academy: Partie besprechen ----------
const an = {nr: 0}, chance = w => Math.abs(w) > 5e5 ? (w > 0 ? 98 : 2) : Math.max(5, Math.min(95, 100 / (1 + Math.exp(-w / 350))));
function merkePartie(r) { // die letzte Partie mit eigener Seite, ohne den Eintrag „aufgegeben“
  const ich = meine(), m = (modus === 'netz' ? NETZ.st.m : lokal).filter(t => t[0] !== 'R'); if (m.length < 6) return;
  merk('tak-partie', JSON.stringify({m: m.join(' '), f: ich, g: modus === 'ki' ? ki.s[0].toUpperCase() + ki.s.slice(1) : NAMEN()[1 - ich], s: modus === 'ki' ? ki.s : 'mittel', e: (r.sieger < 0 ? 'unentschieden' : r.sieger === ich ? 'gewonnen' : 'verloren') + (r.wie === 'flach' ? ` ${r.punkte[ich]} zu ${r.punkte[1 - ich]}` : '')})) }
async function besprechen(a) {
  anfang('analyse'); Object.assign(an, a, {zuege: a.m.split(' '), werte: [], sel: null, fertig: false}); const nr = ++an.nr, idx = an.zuege.map((_, i) => i).filter(i => (i & 1) === a.f && i > 1);
  z = T.spiele(an.zuege); an.alle = idx; brett(z); anaHud(); hud(); spielBlick();
  for (const i of idx) { const v = T.spiele(an.zuege.slice(0, i)), r = await frage(v, '', an.zuege[i]); if (nr !== an.nr || modus !== 'analyse') return; if (r) an.werte.push(deute(i, v, r)); anaHud() }
  an.fertig = true; an.stellen = [...an.werte].filter(x => x.verlust >= 15).sort((x, y) => y.verlust - x.verlust || x.i - y.i).slice(0, 3).sort((x, y) => x.i - y.i);
  const start = an.stellen.length ? an.stellen.reduce((x, y) => y.verlust > x.verlust ? y : x) : an.werte.reduce((x, y) => y.verlust > x.verlust ? y : x, an.werte[0]); klang([523, 659]); if (start) zeigStelle(start) }
const artText = t => t[0] === 'S' ? 'Eine Mauer' : t[0] === 'C' ? 'Dein Schlussstein' : t.length === 2 ? 'Ein flacher Stein' : 'Ein Zug mit dem Stapel von ' + t.slice(1, 3), tat = t => t[0] === 'S' ? 'eine Mauer gestellt' : t[0] === 'C' ? 'den Schlussstein gesetzt' : t.length === 2 ? 'flach gelegt' : 'von ' + t.slice(1, 3) + ' aus gezogen';
function deute(i, v, r) { // Zahlen in Worte: nur, was die Rechnung wirklich hergibt
  const t = an.zuege[i], f = an.f, n = T.zug(v, t), b = r.best, nb = T.zug(v, b), sofort = x => !x.res && T.kinder(x).some(([, q]) => q.res?.sieger === 1 - f), vor = chance(r.w), nach = chance(r.g), o = {i, t, b, vor, nach, verlust: vor - nach}, wo = ' auf dem leuchtenden Feld ', hat = `Du hast ${tat(t)} (roter Ring). `;
  let ti = 'Guter Zug', tx = 'Der Computer hätte hier kaum etwas Besseres gefunden.', kap = 1;
  if (b === t || o.verlust < 3) { if (n.res?.sieger === f) [ti, tx] = ['Der Siegzug', 'Damit war die Partie gewonnen.']; else if (sofort(n)) [ti, tx] = ['Nicht mehr zu retten', 'Hier half kein Zug mehr, der Fehler lag früher.'] }
  else if (nb.res?.sieger === f) [ti, tx] = ['Sieg übersehen', hat + artText(b) + wo + (nb.res.wie === 'strasse' ? 'hätte deine Straße geschlossen.' : 'hätte nach flachen Steinen gewonnen.')], kap = nb.res.wie === 'flach' ? 4 : 1;
  else if (sofort(n) && !sofort(nb)) [ti, tx] = ['Drohung übersehen', hat + artText(b) + wo + 'hätte die Niederlage im nächsten Zug verhindert.'];
  else if (r.w > 5e5) [ti, tx] = ['Gewinn verpasst', hat + artText(b) + wo + 'hätte den Sieg erzwungen, egal was der Gegner antwortet.'];
  else if (r.g < -5e5) [ti, tx] = ['Hier kippte die Partie', hat + 'Danach konnte der Gegner den Sieg erzwingen. Besser war das leuchtende Feld.'];
  else [ti, tx] = [o.verlust >= 15 ? 'Hier war mehr drin' : 'Kleine Ungenauigkeit', hat + artText(b) + wo + (o.verlust >= 15 ? 'hält der Computer für deutlich stärker.' : 'wäre etwas stärker gewesen.')];
  if (kap === 1) kap = b[0] === 'C' || /^\d/.test(b) && T.art(T.oben(v.b[T.feld(b.slice(1, 3))])) === 2 ? 3 : /^[2-5]/.test(b) ? 2 : 1;
  return Object.assign(o, {ti, tx, kap}) }
function zeigStelle(o) {
  an.sel = o; z = T.spiele(an.zuege.slice(0, o.i)); letzte = []; brett(z); const gut = o.b === o.t || o.verlust < 3; S.hl.fill(0);
  if (!gut) { if (/^\d/.test(o.b)) S.hl[T.feld(o.b.slice(1, 3))] = 1; S.hl[zielFeld(o.b)] = 2 }
  const j = zielFeld(o.t), [x, y] = STELLUNG.ort(j), g = SVG('g', {opacity: 0}); g.append(SVG('circle', {r: 2, fill: 'none', stroke: '#fff6ea', 'stroke-width': .62}), SVG('circle', {r: 2, fill: 'none', stroke: gut ? '#4d7a35' : '#c5301c', 'stroke-width': .36})); $('spur').append(g); spur = {m: [{p: [x, z.b[j].length * H, y], g}], t: performance.now()};
  klack(1, .3); anaHud(); hud(); spielBlick() }
function anaHud() {
  const o = an.sel, fort = `${an.werte.length} von ${an.alle.length}`; $('ana').replaceChildren(
    el('div', {className: 'verl'}, ...an.alle.map((i, k) => { const w = an.werte.find(x => x.i === i), b = el('button', {type: 'button', disabled: !w || !an.fertig, ariaLabel: `Dein Zug ${(i >> 1) + 1}`, className: (o && o.i === i ? 'an ' : '') + (an.stellen?.includes(w) ? 'heikel' : ''), onclick: () => zeigStelle(w)}, el('i'), el('small', {textContent: an.alle.length < 13 || o?.i === i || an.stellen?.includes(w) ? (i >> 1) + 1 : ''})); b.firstChild.style.height = (w ? 6 + w.nach * .34 : 3) + 'px'; return b })),
    el('p', {className: 'leg', textContent: an.fertig ? 'Deine Chancen nach jedem Zug (Schätzung)' : `Partie wird nachgerechnet: ${fort} Züge`}),
    ...(o ? [el('h2', {textContent: `Zug ${(o.i >> 1) + 1}: ${o.ti}`}), el('p', {textContent: o.tx + (!an.stellen.length ? ' Grobe Fehler hat er in deiner Partie nicht gefunden.' : '')}), el('div', {className: 'row'}, el('button', {type: 'button', className: 'haupt', textContent: 'Ab hier neu versuchen', onclick: () => { const m = an.zuege.slice(0, o.i).join(' '); merk('tak-ki', JSON.stringify({m, f: an.f, s: an.s})); kiWeiter({m, f: an.f, s: an.s}) }}),
      el('button', {type: 'button', textContent: an.stellen.length > 1 ? 'Nächste Stelle' : 'Academy', onclick: () => { if (an.stellen.length < 2) return akademie(); const k = an.stellen.indexOf(o); zeigStelle(an.stellen[(k + 1) % an.stellen.length]) }}), el('button', {type: 'button', textContent: 'Dazu üben', onclick: () => { const g = geschafft(), K = imKap(o.kap); lektion(K.find(i => !g.has(i)) ?? K[0]) }}))] : [])) }
function lokalStart() { const m = (lies('tak-lokal') || '').split(' ').filter(Boolean), s = T.spiele(m); lokal = s && !s.res ? m : []; anfang('lokal'); lade(lokal); hud(); spielBlick() }
function lokalNeu() { lokal = []; merk('tak-lokal', null); anfang('lokal'); lade([]); hud(); spielBlick() }
function netzStart() { anfang('netz'); lade(NETZ.st.m); if (location.hash !== '#raum-' + NETZ.code.toLowerCase()) try { history.replaceState(null, '', '#raum-' + NETZ.code.toLowerCase()) } catch {} hud(); spielBlick(); if (z.res) sieg() }
let hatte = false, wegSeit = 0;
NETZ.hoer({
  stand(w) { if (modus !== 'netz' || !NETZ.st) return; const m = NETZ.st.m;
    if (w === 'zug' && m.length === zahl() + 1) { const t = m[m.length - 1]; if (ziehe(t)) { nr = m.length; gezogen(t); if (!z.res && amZug()) { if (document.hidden) verpasst = true; else setTimeout(() => klang([659, 880]), 420) } return } }
    zu(); siegT = 0; clearTimeout(siegTimer); letzte = []; lade(m); nr = m.length; hud(); spielBlick(); if (z.res) sieg(); else if (!m.length && NETZ.st.b && NETZ.platz) { klang([392, 523]); toast('Los geht’s', meine() ? 'Du spielst Dunkel, dein Gegner beginnt' : 'Du spielst Hell und beginnst', 2600) } },
  status() { const da = !!NETZ.gegner?.da; if (da) wegSeit = 0; else if (!wegSeit) { wegSeit = performance.now(); setTimeout(() => modus === 'netz' && hud(), 2600) } if (modus === 'netz') hud(); if (NETZ.messung.length) merk('tak-mess', JSON.stringify(NETZ.messung.slice(-60))); if (hatte !== !!NETZ.gegner?.da && modus === 'netz' && NETZ.st?.b && NETZ.platz) { hatte = !!NETZ.gegner?.da; if (z.ply || !hatte) toast('', hatte ? (NETZ.gegner.n || 'Dein Gegner') + ' ist da' : 'Dein Gegner ist gerade weg. Die Partie bleibt stehen.', 2600) } },
  revanche(a, b) { if (revStand[0] !== a || revStand[1] !== b) { revStand = [a, b]; revK(); if (b && !a && z.res) toast('', 'Dein Gegner will eine Revanche') } }
});
let verpasst = false; document.addEventListener('visibilitychange', () => { if (!document.hidden && verpasst) { verpasst = false; if (modus === 'netz' && amZug()) { toast('Du bist am Zug', (NETZ.gegner?.n || 'Dein Gegner') + ' hat gezogen', 2600); klang([659, 880]) } } });
let nr = 0; const zahl = () => z.ply + (z.res?.wie === 'aufgabe' ? 1 : 0);

// ---------- Menü ----------
const DEMO = {b3: [1, 0, 4], d3: [0, 1, 5], a5: [0], e5: [1], c5: [0], b4: [1], d4: [0], a1: [1], c1: [0, 0], e2: [1, 0], d1: [1]};
const stell = (b, ply) => { const n = T.neu(); for (const k in b) { n.b[T.feld(k)] = b[k]; b[k].forEach(q => n.r[q & 1][q >> 1 === 2 ? 1 : 0]--) } n.ply = ply; return n };
const P = [['auf', 'Raum öffnen', () => oeffnen()], ['zu', 'Raum beitreten', () => beitreten()], ['weiter', 'Letzter Raum', () => beitreten(NETZ.letzter())], ['lehre', 'Academy', () => akademie()], ['lokal', 'Ein Gerät', () => lokalStart()], ['regeln', 'Regeln', () => regeln()]];
let seite = 'freund', gewaehlt = false, fahrt;
const demo = () => { z = stell(DEMO, 10); brett(z) }, eintrag = id => P.find(q => q[0] === id);
function oeffne(id) { tonStart(); if (id === 'kiweiter') return kiWeiter(kiStand()); if (id in STUFEN) return kiNeu(id, 0); eintrag(id)[2]() }
// Erst hinfahren, dann öffnen: So sieht man die neue Stelle, bevor die Karte kommt
function fahr(id, ms = 1050) { clearTimeout(fahrt); klack(1, .35); flug(menuKam(id === 'kiweiter' ? 'mittel' : id), 1.5); fahrt = setTimeout(() => modus === 'menu' && $('pop').hidden && oeffne(id), ruhe ? 0 : ms) }
const mk = (id, t, c = '') => el('button', {type: 'button', className: c, textContent: t, onclick: () => fahr(id)});
// „Gegen“ steht fest, daneben Freunde oder Computer, darunter die Auswahl dazu
function menue() {
  const w = (s, t) => { const b = el('button', {type: 'button', textContent: t, ariaLabel: 'Gegen ' + t, onclick: () => seite === s && gewaehlt ? 0 : (klack(s === 'ki' ? .75 : 1, .5), zeigSeite(s))}); b.setAttribute('aria-pressed', s === seite); b.dataset.s = s; return b };
  const a = seite === 'ki' && kiStand(), r = seite === 'freund' && NETZ.letzter(), g = lies('tak-gegner'), l = seite === 'ki' ? [['leicht', 'Leicht'], ['mittel', 'Mittel'], ['schwer', 'Schwer']] : [['auf', 'Raum öffnen'], ['zu', 'Beitreten'], ['lokal', 'Ein Gerät']];
  const wahlen = el('div', {className: 'wahlen'}, ...(a ? [mk('kiweiter', 'Partie fortsetzen (' + a.s + ')', 'breit')] : r ? [mk('weiter', 'Letzter Raum ' + r + (g ? ' mit ' + g : ''), 'breit')] : []), ...l.map(([id, t]) => mk(id, t))); [...wahlen.children].forEach((b, i) => b.style.setProperty('--i', i));
  const alt = $('menue').querySelector('.gegen'); if (alt) { for (const b of alt.querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.s === seite); return $('menue').querySelector('.wahlen').replaceWith(wahlen) }
  $('menue').replaceChildren(el('div', {className: 'gegen'}, el('span', {textContent: 'Gegen', ariaHidden: 'true'}), w('freund', 'Freunde'), w('ki', 'Computer')), wahlen, el('div', {className: 'klein'}, el('button', {type: 'button', textContent: 'Academy', onclick: () => { klack(1, .35); akademie() }}), mk('regeln', 'Regeln')));
}
function zeigSeite(s) { clearTimeout(fahrt); seite = s; gewaehlt = true; menue(); flug(menuKam(s), 1.7) }
function zeig(still) { clearTimeout(fahrt); gewaehlt = akaAn = false; $('menue').className = ''; document.body.classList.remove('akab'); menue(); flug(menuKam('duell'), still ? .01 : 1.7) }
addEventListener('keydown', e => { if (e.key === 'Escape') { if (!$('pop').hidden) zu(); else if (wahl) $('ab').click() } else if (modus === 'menu' && $('pop').hidden && !akaAn && /^Arrow(Left|Right)$/.test(e.key)) { const n = e.key === 'ArrowRight' ? 'ki' : 'freund'; if (n !== seite) zeigSeite(n) } });
function insMenu() { if (modus === 'netz') { NETZ.verlassen(); try { history.replaceState(null, '', '#') } catch {} } anfang('menu'); document.body.classList.add('menu'); $('load').hidden = false; demo(); S.hl.fill(0); zeig(false) }
const uhr = () => $('uhr').textContent = new Date().toLocaleTimeString('de-AT', {hour: '2-digit', minute: '2-digit'}); uhr(); setInterval(uhr, 10000);
const tonT = () => $('mton').textContent = tonAn ? 'Ton aus' : 'Ton an'; tonT(); $('mton').onclick = () => { tonAn = !tonAn; merk('tak-ton', tonAn ? '1' : '0'); tonStart(); tonT(); setTimeout(() => klack(), 60) };
$('mname').onclick = () => karte('Dein Name', [p('So sieht dich dein Gegner.'), feldN()], [['Speichern', () => { name(); zu() }]]);

// ---------- Geheimmenü: fünfmal auf das Logo tippen ----------
let tl = 0, tz = 0; $('logo').onclick = () => { const n = Date.now(); tz = n - tl < 700 ? tz + 1 : 1; tl = n; if (tz >= 5) { tz = 0; geheim() } };
const SZ = {'Straße aus Kalkstein': [{a3: [0], b3: [0], c3: [1, 1, 0], c4: [1, 0], e3: [0], d3: [1], d4: [0, 1, 0], b2: [1], a5: [1], b5: [3], d1: [1]}, 10, ['3d4-3']], 'Straße aus Basalt': [{c1: [1], c2: [0, 1], c3: [1], c5: [1], b4: [0, 0, 5], a2: [0], b2: [0], d3: [0], e4: [2], d2: [0]}, 11, ['2b4>2']],
  'Mauer brechen': [{a3: [0, 1, 0, 4], b3: [1], c3: [0], d3: [3], e3: [0], d2: [1], d4: [1]}, 10, ['3a3>111']], 'Elf Steine hoch': [{c3: [0, 1, 0, 1, 1, 0, 1, 0, 1, 0, 4], c1: [1], a3: [1], e4: [3], b5: [1], d2: [0]}, 10, ['5c3-32']]};
function geheim() { karte('Geheimmenü', [p('Szenen zum Ansehen.')], [...Object.entries(SZ).map(([t, [b, ply, m]]) => [t, () => { zu(); anfang('lokal'); schau = true; z = stell(b, ply); brett(z); hud(); spielBlick(); flug({ziel: [0, .2, 0], dreh: .5, neig: .52, abst: hochkant() ? 17 : 9, bild: .56, v: 0, h: 0, bl: .02}, 1.6); setTimeout(() => { if (!schau) return; ziehe(m[0]); gezogen(); if (!z.res) setTimeout(() => schau && geheim(), 3200) }, 2100) }]), ['Schließen', () => { zu(); if (modus !== 'menu') insMenu() }, 'zart']]) }

// ---------- Start ----------
mass(); demo(); zeig(true); NETZ.start(); requestAnimationFrame(schleife); LADE('', 100);
let gestartet = false; const start = d => { if (gestartet) return; gestartet = true; $('load').classList.add('bereit'); const h = (/^#raum-([a-z0-9]{5})$/i.exec(location.hash) || [])[1]; if (d?.code) NETZ.beitreten(d.code).then(x => x || netzStart()); else if (h) beitreten(h.toUpperCase()) };
window.claude?.hot?.snapshot?.(() => ({code: modus === 'netz' ? NETZ.code : ''}));
const bereit = () => { const h = window.claude?.hot; h?.ready ? h.ready(start) : start(h?.data) }; if (window.STRASSE_DA) bereit(); else window.LOS = bereit;
window.PROBE = {schritt, ziehe, get druck() { return druck }, kam: () => S.kam, S, get z() { return z }, tipp, get wahl() { return wahl }, get modus() { return modus }, foto: () => { schritt(performance.now()); }};
})();
